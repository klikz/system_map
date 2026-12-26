package main

// annotations.go — xaritada erkin matnli yorliqlar

import (
	"net/http"
)

type Annotation struct {
	ID    int     `json:"id"`
	X     float64 `json:"x"`
	Y     float64 `json:"y"`
	Text  string  `json:"text"`
	Color string  `json:"color"`
}

func (s *Server) listAnnotations(w http.ResponseWriter, r *http.Request) {
	rows, err := s.db.Query("SELECT id,x,y,text,color FROM annotations ORDER BY id")
	if err != nil {
		fail(w, 500, err.Error())
		return
	}
	defer rows.Close()
	out := []Annotation{}
	for rows.Next() {
		var a Annotation
		if err := rows.Scan(&a.ID, &a.X, &a.Y, &a.Text, &a.Color); err != nil {
			fail(w, 500, err.Error())
			return
		}
		out = append(out, a)
	}
	sendJSON(w, 200, out)
}

func (s *Server) createAnnotation(w http.ResponseWriter, r *http.Request) {
	var a Annotation
	if err := decode(r, &a); err != nil || clean(a.Text) == "" {
		fail(w, 400, "matn kerak")
		return
	}
	res, err := s.db.Exec("INSERT INTO annotations(x,y,text,color) VALUES(?,?,?,?)",
		a.X, a.Y, clean(a.Text), orDefault(a.Color, "#fbbf24"))
	if err != nil {
		fail(w, 500, err.Error())
		return
	}
	id, _ := res.LastInsertId()
	s.auditLog(r, "create", "annotation", int(id))
	sendJSON(w, 201, map[string]int{"id": int(id)})
}

func (s *Server) updateAnnotation(w http.ResponseWriter, r *http.Request) {
	id, _ := idFrom(r)
	var a Annotation
	if err := decode(r, &a); err != nil {
		fail(w, 400, "nota'g'ri so'rov")
		return
	}
	if _, err := s.db.Exec("UPDATE annotations SET x=?,y=?,text=?,color=? WHERE id=?",
		a.X, a.Y, a.Text, a.Color, id); err != nil {
		fail(w, 500, err.Error())
		return
	}
	s.auditLog(r, "update", "annotation", id)
	sendJSON(w, 200, map[string]string{"ok": "saqlandi"})
}

func (s *Server) deleteAnnotation(w http.ResponseWriter, r *http.Request) {
	id, _ := idFrom(r)
	if _, err := s.db.Exec("DELETE FROM annotations WHERE id=?", id); err != nil {
		fail(w, 500, err.Error())
		return
	}
	s.auditLog(r, "delete", "annotation", id)
	sendJSON(w, 200, map[string]string{"ok": "o'chirildi"})
}