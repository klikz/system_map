package main

// introspect.go — MySQL/PostgreSQL/OData (1C) orqali jadvallarni avtomatik olish

import (
	"database/sql"
	"encoding/json"
	"encoding/xml"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"

	_ "github.com/go-sql-driver/mysql"
	_ "github.com/lib/pq"
)

type tableInfo struct {
	Name    string   `json:"name"`
	Columns []column `json:"columns"`
}

type column struct {
	Name string `json:"name"`
	Type string `json:"type"`
}

// ---------- MySQL ----------

func (s *Server) introspectMySQL(w http.ResponseWriter, r *http.Request) {
	var b struct {
		Host, Port, User, Password, DB string
	}
	if err := decode(r, &b); err != nil || b.Host == "" || b.DB == "" {
		fail(w, 400, "host va db kerak")
		return
	}
	port := orDefault(b.Port, "3306")
	dsn := fmt.Sprintf("%s:%s@tcp(%s:%s)/%s?timeout=10s", b.User, b.Password, b.Host, port, b.DB)
	db, err := sql.Open("mysql", dsn)
	if err != nil {
		fail(w, 502, err.Error())
		return
	}
	defer db.Close()
	tables, err := readSQLTables(db, `
		SELECT table_name, column_name, data_type
		FROM information_schema.columns
		WHERE table_schema = ?
		ORDER BY table_name, ordinal_position`, b.DB)
	if err != nil {
		fail(w, 502, err.Error())
		return
	}
	sendJSON(w, 200, map[string]any{"tables": tables})
}

// ---------- PostgreSQL ----------

func (s *Server) introspectPostgres(w http.ResponseWriter, r *http.Request) {
	var b struct {
		Host, Port, User, Password, DB string
	}
	if err := decode(r, &b); err != nil || b.Host == "" || b.DB == "" {
		fail(w, 400, "host va db kerak")
		return
	}
	port := orDefault(b.Port, "5432")
	dsn := fmt.Sprintf("host=%s port=%s user=%s password=%s dbname=%s sslmode=disable connect_timeout=10",
		b.Host, port, b.User, b.Password, b.DB)
	db, err := sql.Open("postgres", dsn)
	if err != nil {
		fail(w, 502, err.Error())
		return
	}
	defer db.Close()
	tables, err := readSQLTables(db, `
		SELECT table_name, column_name, data_type
		FROM information_schema.columns
		WHERE table_schema = 'public'
		ORDER BY table_name, ordinal_position`)
	if err != nil {
		fail(w, 502, err.Error())
		return
	}
	sendJSON(w, 200, map[string]any{"tables": tables})
}

func readSQLTables(db *sql.DB, query string, args ...any) ([]tableInfo, error) {
	rows, err := db.Query(query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	byTable := map[string]*tableInfo{}
	order := []string{}
	for rows.Next() {
		var t, c, ty string
		if err := rows.Scan(&t, &c, &ty); err != nil {
			return nil, err
		}
		ti, ok := byTable[t]
		if !ok {
			ti = &tableInfo{Name: t}
			byTable[t] = ti
			order = append(order, t)
		}
		ti.Columns = append(ti.Columns, column{Name: c, Type: ty})
	}
	out := []tableInfo{}
	for _, t := range order {
		out = append(out, *byTable[t])
	}
	return out, nil
}

// ---------- OData (1C va boshqa) ----------

type odataMetadata struct {
	EntityTypes struct {
		EntityType []struct {
			Name string `xml:"Name,attr"`
		} `xml:"EntityType"`
	} `xml:"EntityTypes"`
}

func (s *Server) introspectOData(w http.ResponseWriter, r *http.Request) {
	var b struct{ URL string }
	if err := decode(r, &b); err != nil || clean(b.URL) == "" {
		fail(w, 400, "url kerak")
		return
	}
	base := strings.TrimRight(b.URL, "/")
	if !strings.Contains(base, "$metadata") {
		base += "/$metadata"
	}
	client := &http.Client{Timeout: 30 * time.Second}
	resp, err := client.Get(base)
	if err != nil {
		fail(w, 502, err.Error())
		return
	}
	defer resp.Body.Close()
	data, err := io.ReadAll(resp.Body)
	if err != nil {
		fail(w, 502, err.Error())
		return
	}
	var meta odataMetadata
	if err := xml.Unmarshal(data, &meta); err != nil {
		fail(w, 502, "$metadata o'qilmadi: "+err.Error())
		return
	}
	tables := []tableInfo{}
	for _, et := range meta.EntityTypes.EntityType {
		if et.Name != "" {
			tables = append(tables, tableInfo{Name: et.Name})
		}
	}
	if len(tables) == 0 {
		fail(w, 502, "metadata'da EntityType topilmadi")
		return
	}
	sendJSON(w, 200, map[string]any{"tables": tables})
}

// ---------- Import (tanlangan jadvallarni store qilish) ----------

func (s *Server) introspectImport(w http.ResponseWriter, r *http.Request) {
	var req struct {
		SystemID   int         `json:"system_id"`
		SystemName string      `json:"system_name"`
		Tables     []tableInfo `json:"tables"`
	}
	if err := decode(r, &req); err != nil {
		fail(w, 400, "nota'g'ri so'rov")
		return
	}
	sysID := req.SystemID
	if sysID == 0 {
		name := orDefault(req.SystemName, "Yangi ma'lumot ombori")
		var err error
		sysID, err = s.ensureSystem(name, "database", "#059669")
		if err != nil {
			fail(w, 500, err.Error())
			return
		}
	}
	created := 0
	for _, t := range req.Tables {
		kf, _ := json.Marshal(t.Columns)
		var exists int
		s.db.QueryRow("SELECT id FROM data_stores WHERE system_id=? AND ref=?", sysID, t.Name).Scan(&exists)
		if exists > 0 {
			s.db.Exec("UPDATE data_stores SET name=?, key_fields=?, updated_at=datetime('now') WHERE id=?",
				t.Name, string(kf), exists)
		} else {
			s.db.Exec("INSERT INTO data_stores(system_id,name,kind,ref,key_fields,description,created_by) VALUES(?,?,'table',?,?,?,?)",
				sysID, t.Name, t.Name, string(kf), "Avtomatik introspection", userFromCtx(r).ID)
		}
		created++
	}
	s.auditLog(r, "introspect_import", "system", sysID)
	sendJSON(w, 200, map[string]any{"ok": "import tugadi", "created": created, "system_id": sysID})
}

func (s *Server) ensureSystem(name, kind, color string) (int, error) {
	var id int
	err := s.db.QueryRow("SELECT id FROM systems WHERE name=?", name).Scan(&id)
	if err == nil {
		return id, nil
	}
	res, err := s.db.Exec("INSERT INTO systems(name,kind,color,created_by) VALUES(?,?,?,?)",
		name, kind, color, 0)
	if err != nil {
		return 0, err
	}
	id64, err := res.LastInsertId()
	return int(id64), err
}