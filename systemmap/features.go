package main

// features.go — Excel/CSV eksport, versiyalar tarixi (revisions), qidiruv

import (
	"encoding/json"
	"fmt"
	"net/http"
	"strconv"
	"strings"
)

// ---------- CSV eksport ----------

func sendCSV(w http.ResponseWriter, filename string, headers []string, rows [][]string) {
	w.Header().Set("Content-Type", "text/csv; charset=utf-8")
	w.Header().Set("Content-Disposition", `attachment; filename="`+filename+`"`)
	w.Write([]byte("\xEF\xBB\xBF")) // BOM — Excel'da to'g'ri ochilishi uchun
	csvLine := func(cells []string) string {
		out := make([]string, len(cells))
		for i, c := range cells {
			if strings.ContainsAny(c, ",\"\n") {
				c = `"` + strings.ReplaceAll(c, `"`, `""`) + `"`
			}
			out[i] = c
		}
		return strings.Join(out, ",") + "\n"
	}
	fmt.Fprintln(w, csvLine(headers))
	for _, r := range rows {
		fmt.Fprintln(w, csvLine(r))
	}
}

func itoa(n int) string { return strconv.Itoa(n) }

func nilItoip(p *int) string {
	if p == nil {
		return ""
	}
	return itoa(*p)
}

func (s *Server) exportSystems(w http.ResponseWriter, r *http.Request) {
	rows, err := s.db.Query(`SELECT id,name,kind,color,description,created_at FROM systems ORDER BY name`)
	if err != nil {
		fail(w, 500, err.Error())
		return
	}
	defer rows.Close()
	out := [][]string{}
	for rows.Next() {
		var id int
		var name, kind, color, desc, created string
		if err := rows.Scan(&id, &name, &kind, &color, &desc, &created); err != nil {
			fail(w, 500, err.Error())
			return
		}
		out = append(out, []string{itoa(id), name, kind, color, desc, created})
	}
	sendCSV(w, "tizimlar.csv", []string{"ID", "Nomi", "Turi", "Rang", "Tavsif", "Yaratilgan"}, out)
}

func (s *Server) exportStores(w http.ResponseWriter, r *http.Request) {
	rows, err := s.db.Query(`SELECT d.id, d.system_id, sys.name, d.name, d.kind, d.ref, d.key_fields, d.description
		FROM data_stores d JOIN systems sys ON sys.id=d.system_id ORDER BY sys.name, d.name`)
	if err != nil {
		fail(w, 500, err.Error())
		return
	}
	defer rows.Close()
	out := [][]string{}
	for rows.Next() {
		var id, sysID int
		var sysName, name, kind, ref, kf, desc string
		if err := rows.Scan(&id, &sysID, &sysName, &name, &kind, &ref, &kf, &desc); err != nil {
			fail(w, 500, err.Error())
			return
		}
		out = append(out, []string{itoa(id), sysName, name, kind, ref, kf, desc})
	}
	sendCSV(w, "malumot_joylari.csv", []string{"ID", "Tizim", "Nomi", "Turi", "Texnik ref", "Muhim maydonlar", "Tavsif"}, out)
}

func (s *Server) exportConnections(w http.ResponseWriter, r *http.Request) {
	rows, err := s.db.Query(`SELECT c.id, fs.name, ts.name,
		COALESCE(dfs.name,''), COALESCE(dts.name,''),
		c.label, c.direction, c.protocol, c.format, c.schedule, c.transform, c.description
		FROM connections c
		JOIN systems fs ON fs.id=c.from_system_id
		JOIN systems ts ON ts.id=c.to_system_id
		LEFT JOIN data_stores dfs ON dfs.id=c.from_store_id
		LEFT JOIN data_stores dts ON dts.id=c.to_store_id
		ORDER BY c.id`)
	if err != nil {
		fail(w, 500, err.Error())
		return
	}
	defer rows.Close()
	out := [][]string{}
	for rows.Next() {
		var id int
		var fsName, tsName, dfsName, dtsName string
		var label, dir, proto, format, sched, tr, desc string
		if err := rows.Scan(&id, &fsName, &tsName, &dfsName, &dtsName,
			&label, &dir, &proto, &format, &sched, &tr, &desc); err != nil {
			fail(w, 500, err.Error())
			return
		}
		out = append(out, []string{id2s(id), fsName, tsName, dfsName, dtsName,
			label, dir, proto, format, sched, tr, desc})
	}
	sendCSV(w, "boglanishlar.csv",
		[]string{"ID", "Manba tizim", "Manzil tizim", "Manba joy", "Manzil joy",
			"Nomi", "Yo'nalish", "Protokol", "Format", "Jadval", "Transformatsiya", "Tavsif"}, out)
}

func id2s(n int) string { return strconv.Itoa(n) }

// ---------- Qidiruv ----------

// qFilter — LIKE filtri uchun xavfsiz parametr qaytaradi
func qFilter(q string) (string, string) {
	if clean(q) == "" {
		return "", ""
	}
	return " LIKE ?", "%" + clean(q) + "%"
}

func (s *Server) searchSystems(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query().Get("q")
	rows, err := s.db.Query(`SELECT id,name,kind,color,description,created_at,updated_at
		FROM systems WHERE name LIKE ? ORDER BY name`, "%"+q+"%")
	if err != nil {
		fail(w, 500, err.Error())
		return
	}
	defer rows.Close()
	out := []System{}
	for rows.Next() {
		var x System
		if err := rows.Scan(&x.ID, &x.Name, &x.Kind, &x.Color, &x.Description, &x.CreatedAt, &x.UpdatedAt); err != nil {
			fail(w, 500, err.Error())
			return
		}
		out = append(out, x)
	}
	sendJSON(w, 200, out)
}

// ---------- Revisions (versiyalar tarixi) ----------

// saveRevision — tahrir/o'chirishdan OLDIN eski holatni saqlaydi
func (s *Server) saveRevision(r *http.Request, entity string, id int) {
	var cols, vals string
	var args []any
	switch entity {
	case "system":
		cols, vals = "name,kind,color,description", "?,?,?,?"
	case "store":
		cols, vals = "system_id,name,kind,ref,key_fields,description", "?,?,?,?,?,?"
	case "connection":
		cols, vals = "from_system_id,to_system_id,from_store_id,to_store_id,label,direction,protocol,format,schedule,transform,description",
			"?,?,?,?,?,?,?,?,?,?,?"
	default:
		return
	}
	q := "SELECT " + cols + " FROM " + tableName(entity) + " WHERE id=?"
	args = append(args, id)
	rows, err := s.db.Query(q, args...)
	if err != nil {
		return
	}
	defer rows.Close()
	if !rows.Next() {
		return
	}
	dest := make([]any, strings.Count(vals, "?"))
	for i := range dest {
		dest[i] = new(any)
	}
	if err := rows.Scan(dest...); err != nil {
		return
	}
	m := map[string]any{}
	fieldNames := strings.Split(cols, ",")
	for i, fname := range fieldNames {
		v := *(dest[i]).(*any)
		m[fname] = v
	}
	snap, _ := json.Marshal(m)
	uid := 0
	if u := userFromCtx(r); u != nil {
		uid = u.ID
	}
	s.db.Exec("INSERT INTO revisions(entity,entity_id,user_id,snapshot) VALUES(?,?,?,?)",
		entity, id, uid, string(snap))
}

func tableName(entity string) string {
	switch entity {
	case "system":
		return "systems"
	case "store":
		return "data_stores"
	case "connection":
		return "connections"
	}
	return ""
}

func (s *Server) listRevisions(w http.ResponseWriter, r *http.Request) {
	q := `SELECT rv.id, rv.entity, rv.entity_id, rv.created_at, u.username
		FROM revisions rv LEFT JOIN users u ON u.id=rv.user_id`
	args := []any{}
	conds := []string{}
	if e := r.URL.Query().Get("entity"); e != "" {
		conds = append(conds, "rv.entity=?")
		args = append(args, e)
	}
	if idStr := r.URL.Query().Get("entity_id"); idStr != "" {
		conds = append(conds, "rv.entity_id=?")
		args = append(args, idStr)
	}
	if len(conds) > 0 {
		q += " WHERE " + strings.Join(conds, " AND ")
	}
	q += " ORDER BY rv.id DESC LIMIT 300"
	rows, err := s.db.Query(q, args...)
	if err != nil {
		fail(w, 500, err.Error())
		return
	}
	defer rows.Close()
	type rev struct {
		ID        int    `json:"id"`
		Entity    string `json:"entity"`
		EntityID  int    `json:"entity_id"`
		CreatedAt string `json:"created_at"`
		User      string `json:"user"`
	}
	out := []rev{}
	for rows.Next() {
		var x rev
		var uname *string
		if err := rows.Scan(&x.ID, &x.Entity, &x.EntityID, &x.CreatedAt, &uname); err != nil {
			fail(w, 500, err.Error())
			return
		}
		if uname != nil {
			x.User = *uname
		}
		out = append(out, x)
	}
	sendJSON(w, 200, out)
}

func (s *Server) restoreRevision(w http.ResponseWriter, r *http.Request) {
	id, _ := idFrom(r)
	var entity string
	var entityID int
	var snap string
	err := s.db.QueryRow("SELECT entity,entity_id,snapshot FROM revisions WHERE id=?", id).
		Scan(&entity, &entityID, &snap)
	if err != nil {
		fail(w, 404, "versiya topilmadi")
		return
	}
	var m map[string]any
	if err := json.Unmarshal([]byte(snap), &m); err != nil {
		fail(w, 500, "snapshot buzilgan")
		return
	}
	// Snapshot maydonlarini UPDATE ga aylantiramiz
	fields := make([]string, 0, len(m))
	sets := []string{}
	args := []any{}
	for k, v := range m {
		fields = append(fields, k)
		sets = append(sets, k+"=?")
		args = append(args, v)
	}
	args = append(args, entityID)
	q := "UPDATE " + tableName(entity) + " SET " + strings.Join(sets, ",") +
		",updated_at=datetime('now') WHERE id=?"
	res, err := s.db.Exec(q, args...)
	if err != nil {
		fail(w, 500, err.Error())
		return
	}
	if n, _ := res.RowsAffected(); n == 0 {
		fail(w, 409, "yozuv o'chirilgan bo'lishi mumkin — avval uni tiklang")
		return
	}
	s.saveRevision(r, entity, entityID) // joriy holatni ham saqlaymiz
	s.auditLog(r, "restore", entity, entityID)
	sendJSON(w, 200, map[string]string{"ok": "versiya qaytarildi"})
}