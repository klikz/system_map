package main

// api.go — systems / stores / connections CRUD + graph + audit

import (
	"database/sql"
	"encoding/json"
	"errors"
	"net/http"
	"strconv"
	"strings"
)

// ---------- systems ----------

func (s *Server) listSystems(w http.ResponseWriter, r *http.Request) {
	q := `SELECT id,name,kind,color,description,pos_x,pos_y,created_at,updated_at FROM systems`
	args := []any{}
	if qq := r.URL.Query().Get("q"); clean(qq) != "" {
		q += " WHERE name LIKE ?"
		args = append(args, "%"+clean(qq)+"%")
	}
	q += " ORDER BY name"
	rows, err := s.db.Query(q, args...)
	if err != nil {
		fail(w, 500, err.Error())
		return
	}
	defer rows.Close()
	out := []System{}
	for rows.Next() {
		var x System
		if err := rows.Scan(&x.ID, &x.Name, &x.Kind, &x.Color, &x.Description, &x.PosX, &x.PosY, &x.CreatedAt, &x.UpdatedAt); err != nil {
			fail(w, 500, err.Error())
			return
		}
		out = append(out, x)
	}
	sendJSON(w, 200, out)
}

func (s *Server) createSystem(w http.ResponseWriter, r *http.Request) {
	var b System
	if err := decode(r, &b); err != nil || clean(b.Name) == "" {
		fail(w, 400, "nom kerak")
		return
	}
	res, err := s.db.Exec(`INSERT INTO systems(name,kind,color,description,created_by)
		VALUES(?,?,?,?,?)`, clean(b.Name), orDefault(b.Kind, "system"),
		orDefault(b.Color, "#22d3ee"), b.Description, userFromCtx(r).ID)
	if err != nil {
		fail(w, 500, err.Error())
		return
	}
	id, _ := res.LastInsertId()
	s.auditLog(r, "create", "system", int(id))
	sendJSON(w, 201, map[string]int{"id": int(id)})
}

func (s *Server) updateSystem(w http.ResponseWriter, r *http.Request) {
	id, err := idFrom(r)
	if err != nil {
		fail(w, 400, "id xato")
		return
	}
	var b System
	if err := decode(r, &b); err != nil || clean(b.Name) == "" {
		fail(w, 400, "nom kerak")
		return
	}
	s.saveRevision(r, "system", id)
	_, err = s.db.Exec(`UPDATE systems SET name=?,kind=?,color=?,description=?,pos_x=?,pos_y=?,
		updated_at=datetime('now') WHERE id=?`,
		clean(b.Name), b.Kind, b.Color, b.Description, b.PosX, b.PosY, id)
	if err != nil {
		fail(w, 500, err.Error())
		return
	}
	s.auditLog(r, "update", "system", id)
	sendJSON(w, 200, map[string]string{"ok": "saqlandi"})
}

func (s *Server) deleteSystem(w http.ResponseWriter, r *http.Request) {
	id, _ := idFrom(r)
	s.saveRevision(r, "system", id)
	if _, err := s.db.Exec("DELETE FROM systems WHERE id=?", id); err != nil {
		fail(w, 500, err.Error())
		return
	}
	s.auditLog(r, "delete", "system", id)
	sendJSON(w, 200, map[string]string{"ok": "o'chirildi"})
}

// ---------- stores ----------

func (s *Server) listStores(w http.ResponseWriter, r *http.Request) {
	q := `SELECT id,system_id,name,kind,ref,key_fields,description,pos_x,pos_y FROM data_stores`
	args := []any{}
	conds := []string{}
	if sid := r.URL.Query().Get("system_id"); sid != "" {
		conds = append(conds, "system_id=?")
		args = append(args, sid)
	}
	if qq := r.URL.Query().Get("q"); clean(qq) != "" {
		conds = append(conds, "(name LIKE ? OR ref LIKE ?)")
		args = append(args, "%"+clean(qq)+"%", "%"+clean(qq)+"%")
	}
	if len(conds) > 0 {
		q += " WHERE " + strings.Join(conds, " AND ")
	}
	q += " ORDER BY name"
	rows, err := s.db.Query(q, args...)
	if err != nil {
		fail(w, 500, err.Error())
		return
	}
	defer rows.Close()
	out := []Store{}
	for rows.Next() {
		var x Store
		var kf string
		if err := rows.Scan(&x.ID, &x.SystemID, &x.Name, &x.Kind, &x.Ref, &kf, &x.Description, &x.PosX, &x.PosY); err != nil {
			fail(w, 500, err.Error())
			return
		}
		x.KeyFieldsJSON = json.RawMessage(kf)
		out = append(out, x)
	}
	sendJSON(w, 200, out)
}

func (s *Server) createStore(w http.ResponseWriter, r *http.Request) {
	var b Store
	if err := decode(r, &b); err != nil || clean(b.Name) == "" || b.SystemID == 0 {
		fail(w, 400, "nom va system_id kerak")
		return
	}
	if len(b.KeyFieldsJSON) == 0 {
		b.KeyFieldsJSON = json.RawMessage("[]")
	}
	res, err := s.db.Exec(`INSERT INTO data_stores(system_id,name,kind,ref,key_fields,description,pos_x,pos_y,created_by)
		VALUES(?,?,?,?,?,?,?,?,?)`,
		b.SystemID, clean(b.Name), orDefault(b.Kind, "model"), b.Ref,
		string(b.KeyFieldsJSON), b.Description, b.PosX, b.PosY, userFromCtx(r).ID)
	if err != nil {
		fail(w, 500, err.Error())
		return
	}
	id, _ := res.LastInsertId()
	s.auditLog(r, "create", "store", int(id))
	sendJSON(w, 201, map[string]int{"id": int(id)})
}

func (s *Server) updateStore(w http.ResponseWriter, r *http.Request) {
	id, _ := idFrom(r)
	var b Store
	if err := decode(r, &b); err != nil || clean(b.Name) == "" {
		fail(w, 400, "nom kerak")
		return
	}
	s.saveRevision(r, "store", id)
	_, err := s.db.Exec(`UPDATE data_stores SET name=?,kind=?,ref=?,key_fields=?,
		description=?,pos_x=?,pos_y=?,updated_at=datetime('now') WHERE id=?`,
		clean(b.Name), b.Kind, b.Ref, nullBytes(b.KeyFieldsJSON, "[]"),
		b.Description, b.PosX, b.PosY, id)
	if err != nil {
		fail(w, 500, err.Error())
		return
	}
	s.auditLog(r, "update", "store", id)
	sendJSON(w, 200, map[string]string{"ok": "saqlandi"})
}

func (s *Server) deleteStore(w http.ResponseWriter, r *http.Request) {
	id, _ := idFrom(r)
	s.saveRevision(r, "store", id)
	if _, err := s.db.Exec("DELETE FROM data_stores WHERE id=?", id); err != nil {
		fail(w, 500, err.Error())
		return
	}
	s.auditLog(r, "delete", "store", id)
	sendJSON(w, 200, map[string]string{"ok": "o'chirildi"})
}

// ---------- connections ----------

func (s *Server) listConnections(w http.ResponseWriter, r *http.Request) {
	q := `SELECT id,from_system_id,to_system_id,from_store_id,to_store_id,
		label,direction,protocol,format,schedule,transform,description,api_url,auth_note,api_method,api_headers,api_body,api_response_fields FROM connections`
	args := []any{}
	if qq := r.URL.Query().Get("q"); clean(qq) != "" {
		q += " WHERE label LIKE ?"
		args = append(args, "%"+clean(qq)+"%")
	}
	q += " ORDER BY id"
	rows, err := s.db.Query(q, args...)
	if err != nil {
		fail(w, 500, err.Error())
		return
	}
	defer rows.Close()
	out := []Connection{}
	for rows.Next() {
		var x Connection
		if err := rows.Scan(&x.ID, &x.FromSystemID, &x.ToSystemID, &x.FromStoreID, &x.ToStoreID,
			&x.Label, &x.Direction, &x.Protocol, &x.Format, &x.Schedule, &x.Transform, &x.Description,
			&x.ApiURL, &x.AuthNote, &x.ApiMethod, &x.ApiHeaders, &x.ApiBody, &x.ApiRespFields); err != nil {
			fail(w, 500, err.Error())
			return
		}
		out = append(out, x)
	}
	sendJSON(w, 200, out)
}

func connFromBody(r *http.Request) (Connection, error) {
	var b Connection
	if err := decode(r, &b); err != nil {
		return b, err
	}
	if b.FromSystemID == 0 || b.ToSystemID == 0 {
		return b, errors.New("from/to tizim kerak")
	}
	return b, nil
}

func (s *Server) createConnection(w http.ResponseWriter, r *http.Request) {
	b, err := connFromBody(r)
	if err != nil {
		fail(w, 400, err.Error())
		return
	}
	res, err := s.db.Exec(`INSERT INTO connections
		(from_system_id,to_system_id,from_store_id,to_store_id,label,direction,protocol,format,schedule,transform,description,api_url,auth_note,api_method,api_headers,api_body,api_response_fields,created_by)
		VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
		b.FromSystemID, b.ToSystemID, b.FromStoreID, b.ToStoreID,
		b.Label, orDefault(b.Direction, "one-way"), b.Protocol, b.Format,
		b.Schedule, b.Transform, b.Description, b.ApiURL, b.AuthNote,
		orDefault(b.ApiMethod, "GET"), b.ApiHeaders, b.ApiBody, orDefault(b.ApiRespFields, "[]"), userFromCtx(r).ID)
	if err != nil {
		fail(w, 500, err.Error())
		return
	}
	id, _ := res.LastInsertId()
	s.auditLog(r, "create", "connection", int(id))
	sendJSON(w, 201, map[string]int{"id": int(id)})
}

func (s *Server) updateConnection(w http.ResponseWriter, r *http.Request) {
	id, _ := idFrom(r)
	b, err := connFromBody(r)
	if err != nil {
		fail(w, 400, err.Error())
		return
	}
	s.saveRevision(r, "connection", id)
	_, err = s.db.Exec(`UPDATE connections SET from_system_id=?,to_system_id=?,
		from_store_id=?,to_store_id=?,label=?,direction=?,protocol=?,format=?,
		schedule=?,transform=?,description=?,api_url=?,auth_note=?,api_method=?,api_headers=?,api_body=?,api_response_fields=?,updated_at=datetime('now') WHERE id=?`,
		b.FromSystemID, b.ToSystemID, b.FromStoreID, b.ToStoreID,
		b.Label, b.Direction, b.Protocol, b.Format, b.Schedule, b.Transform,
		b.Description, b.ApiURL, b.AuthNote, b.ApiMethod, b.ApiHeaders, b.ApiBody, b.ApiRespFields, id)
	if err != nil {
		fail(w, 500, err.Error())
		return
	}
	s.auditLog(r, "update", "connection", id)
	sendJSON(w, 200, map[string]string{"ok": "saqlandi"})
}

func (s *Server) deleteConnection(w http.ResponseWriter, r *http.Request) {
	id, _ := idFrom(r)
	s.saveRevision(r, "connection", id)
	if _, err := s.db.Exec("DELETE FROM connections WHERE id=?", id); err != nil {
		fail(w, 500, err.Error())
		return
	}
	s.auditLog(r, "delete", "connection", id)
	sendJSON(w, 200, map[string]string{"ok": "o'chirildi"})
}

// ---------- graph ----------

func (s *Server) graph(w http.ResponseWriter, r *http.Request) {
	systems, _ := s.systemsList()
	stores, _ := s.storesList()
	conns, _ := s.connsList()

	nodes := make([]map[string]any, 0)
	for _, sys := range systems {
		nodes = append(nodes, map[string]any{
			"id": sys.ID, "type": "system", "name": sys.Name,
			"kind": sys.Kind, "color": sys.Color,
			"pos_x": sys.PosX, "pos_y": sys.PosY,
		})
	}
	for _, st := range stores {
		nodes = append(nodes, map[string]any{
			"id": 100000 + st.ID, "type": "store", "name": st.Name,
			"kind": st.Kind, "system_id": st.SystemID,
			"pos_x": st.PosX, "pos_y": st.PosY,
		})
	}
	edges := make([]map[string]any, 0)
	for _, c := range conns {
		from, to := c.FromSystemID, c.ToSystemID
		if c.FromStoreID != nil {
			from = 100000 + *c.FromStoreID
		}
		if c.ToStoreID != nil {
			to = 100000 + *c.ToStoreID
		}
		edges = append(edges, map[string]any{
			"id": c.ID, "from": from, "to": to, "label": c.Label,
			"direction": c.Direction, "protocol": c.Protocol, "format": c.Format,
			"schedule": c.Schedule, "description": c.Description,
			"api_url": c.ApiURL, "auth_note": c.AuthNote,
			"api_method": c.ApiMethod, "api_headers": c.ApiHeaders,
			"api_body": c.ApiBody,
			"api_response_fields": c.ApiRespFields,
		})
	}
	sendJSON(w, 200, map[string]any{"nodes": nodes, "edges": edges})
}

func (s *Server) systemsList() ([]System, error) {
	rows, err := s.db.Query("SELECT id,name,kind,color,pos_x,pos_y FROM systems ORDER BY name")
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []System{}
	for rows.Next() {
		var x System
		if err := rows.Scan(&x.ID, &x.Name, &x.Kind, &x.Color, &x.PosX, &x.PosY); err != nil {
			return nil, err
		}
		out = append(out, x)
	}
	return out, nil
}

// resetLayout — barcha joylashuvlarni default holatga qaytarish
func (s *Server) resetLayout(w http.ResponseWriter, r *http.Request) {
	s.db.Exec("UPDATE systems SET pos_x=0, pos_y=0")
	s.db.Exec("UPDATE data_stores SET pos_x=0, pos_y=0")
	s.auditLog(r, "reset_layout", "system", 0)
	sendJSON(w, 200, map[string]string{"ok": "joylashuv default holatga qaytdi"})
}

func (s *Server) storesList() ([]Store, error) {
	rows, err := s.db.Query("SELECT id,system_id,name,kind,pos_x,pos_y FROM data_stores ORDER BY name")
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []Store{}
	for rows.Next() {
		var x Store
		if err := rows.Scan(&x.ID, &x.SystemID, &x.Name, &x.Kind, &x.PosX, &x.PosY); err != nil {
			return nil, err
		}
		out = append(out, x)
	}
	return out, nil
}

func (s *Server) connsList() ([]Connection, error) {
	rows, err := s.db.Query(`SELECT id,from_system_id,to_system_id,from_store_id,to_store_id,
		label,direction,protocol,format,schedule,description,api_url,auth_note,api_method,api_headers,api_body,api_response_fields FROM connections ORDER BY id`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []Connection{}
	for rows.Next() {
		var x Connection
		if err := rows.Scan(&x.ID, &x.FromSystemID, &x.ToSystemID, &x.FromStoreID, &x.ToStoreID,
			&x.Label, &x.Direction, &x.Protocol, &x.Format, &x.Schedule, &x.Description,
			&x.ApiURL, &x.AuthNote, &x.ApiMethod, &x.ApiHeaders, &x.ApiBody, &x.ApiRespFields); err != nil {
			return nil, err
		}
		out = append(out, x)
	}
	return out, nil
}

// ---------- audit ----------

func (s *Server) audit(w http.ResponseWriter, r *http.Request) {
	rows, err := s.db.Query(`SELECT a.id, a.action, a.entity, a.entity_id, a.created_at, u.username
		FROM audit_log a LEFT JOIN users u ON u.id=a.user_id
		ORDER BY a.id DESC LIMIT 200`)
	if err != nil {
		fail(w, 500, err.Error())
		return
	}
	defer rows.Close()
	type row struct {
		ID        int    `json:"id"`
		Action    string `json:"action"`
		Entity    string `json:"entity"`
		EntityID  int    `json:"entity_id"`
		CreatedAt string `json:"created_at"`
		User      string `json:"user"`
	}
	out := []row{}
	for rows.Next() {
		var x row
		var uname sql.NullString
		if err := rows.Scan(&x.ID, &x.Action, &x.Entity, &x.EntityID, &x.CreatedAt, &uname); err != nil {
			fail(w, 500, err.Error())
			return
		}
		x.User = uname.String
		out = append(out, x)
	}
	sendJSON(w, 200, out)
}

// ---------- kichik yordamchilar ----------

func orDefault(s, def string) string {
	if clean(s) == "" {
		return def
	}
	return s
}

func nullBytes(raw json.RawMessage, def string) string {
	if len(raw) == 0 {
		return def
	}
	return string(raw)
}

var _ = strconv.Itoa
