package main

// users.go — foydalanuvchilarni UI orqali boshqarish (faqat admin)

import (
	"net/http"
)

type userRow struct {
	ID       int    `json:"id"`
	Username string `json:"username"`
	Role     string `json:"role"`
}

func (s *Server) listUsers(w http.ResponseWriter, r *http.Request) {
	rows, err := s.db.Query("SELECT id, username, role FROM users ORDER BY username")
	if err != nil {
		fail(w, 500, err.Error())
		return
	}
	defer rows.Close()
	out := []userRow{}
	for rows.Next() {
		var x userRow
		if err := rows.Scan(&x.ID, &x.Username, &x.Role); err != nil {
			fail(w, 500, err.Error())
			return
		}
		out = append(out, x)
	}
	sendJSON(w, 200, out)
}

func (s *Server) createUser(w http.ResponseWriter, r *http.Request) {
	var b struct {
		Username string `json:"username"`
		Password string `json:"password"`
		Role     string `json:"role"`
	}
	if err := decode(r, &b); err != nil || clean(b.Username) == "" || len(b.Password) < 6 {
		fail(w, 400, "login va kamida 6 belgili parol kerak")
		return
	}
	role := b.Role
	if role != "admin" {
		role = "viewer"
	}
	hash, err := hashPassword(b.Password)
	if err != nil {
		fail(w, 500, err.Error())
		return
	}
	res, err := s.db.Exec("INSERT INTO users(username,password_hash,role) VALUES(?,?,?)",
		clean(b.Username), hash, role)
	if err != nil {
		fail(w, 409, "bunday login allaqachon bor")
		return
	}
	id, _ := res.LastInsertId()
	s.auditLog(r, "create", "user", int(id))
	sendJSON(w, 201, map[string]int{"id": int(id)})
}

func (s *Server) updateUser(w http.ResponseWriter, r *http.Request) {
	id, _ := idFrom(r)
	var b struct {
		Role     string `json:"role"`
		Password string `json:"password"`
	}
	if err := decode(r, &b); err != nil {
		fail(w, 400, "nota'g'ri so'rov")
		return
	}
	if b.Role == "admin" || b.Role == "viewer" {
		if _, err := s.db.Exec("UPDATE users SET role=? WHERE id=?", b.Role, id); err != nil {
			fail(w, 500, err.Error())
			return
		}
	}
	if b.Password != "" {
		if len(b.Password) < 6 {
			fail(w, 400, "parol kamida 6 belgi")
			return
		}
		hash, err := hashPassword(b.Password)
		if err != nil {
			fail(w, 500, err.Error())
			return
		}
		if _, err := s.db.Exec("UPDATE users SET password_hash=? WHERE id=?", hash, id); err != nil {
			fail(w, 500, err.Error())
			return
		}
	}
	s.auditLog(r, "update", "user", id)
	sendJSON(w, 200, map[string]string{"ok": "saqlandi"})
}

func (s *Server) deleteUser(w http.ResponseWriter, r *http.Request) {
	id, _ := idFrom(r)
	cur := userFromCtx(r)
	if cur != nil && cur.ID == id {
		fail(w, 400, "o'zingizni o'chira olmaysiz")
		return
	}
	if _, err := s.db.Exec("DELETE FROM users WHERE id=?", id); err != nil {
		fail(w, 500, err.Error())
		return
	}
	s.auditLog(r, "delete", "user", id)
	sendJSON(w, 200, map[string]string{"ok": "o'chirildi"})
}