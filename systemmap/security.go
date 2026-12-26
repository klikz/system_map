package main

// security.go — o'z parolini uzlash va ma'lumotlar zaxirasi (backup)

import (
	"net/http"
	"os"
	"path/filepath"
	"time"
)

// changePassword — kirgan foydalanuvchi o'z parolini uzlaydi (must_change ni ham o'chiradi)
func (s *Server) changePassword(w http.ResponseWriter, r *http.Request) {
	u := userFromCtx(r)
	var b struct {
		OldPassword string `json:"old_password"`
		NewPassword string `json:"new_password"`
	}
	if err := decode(r, &b); err != nil {
		fail(w, 400, "nota'g'ri so'rov")
		return
	}
	if len(b.NewPassword) < 6 {
		fail(w, 400, "yangi parol kamida 6 belgi")
		return
	}
	// Eski parolni tekshirish (must_change bo'lmasa ham)
	var hash string
	err := s.db.QueryRow("SELECT password_hash FROM users WHERE id=?", u.ID).Scan(&hash)
	if err != nil {
		fail(w, 500, err.Error())
		return
	}
	if !checkPassword(b.OldPassword, hash) {
		fail(w, 401, "eski parol xato")
		return
	}
	newHash, err := hashPassword(b.NewPassword)
	if err != nil {
		fail(w, 500, err.Error())
		return
	}
	if _, err := s.db.Exec("UPDATE users SET password_hash=?, must_change=0 WHERE id=?", newHash, u.ID); err != nil {
		fail(w, 500, err.Error())
		return
	}
	s.auditLog(r, "change_password", "user", u.ID)
	sendJSON(w, 200, map[string]string{"ok": "parol uzgartirildi"})
}

// backup — SQLite VACUUM INTO orqali xavfsiz nusxa (server ishlab turganda ham)
func (s *Server) backup(w http.ResponseWriter, r *http.Request) {
	dir := "backups"
	if err := os.MkdirAll(dir, 0755); err != nil {
		fail(w, 500, err.Error())
		return
	}
	name := "systemmap-" + time.Now().Format("2006-01-02_150405") + ".db"
	path := filepath.Join(dir, name)
	// VACUUM INTO — bitta SQL buyrug'ida konzistent nusxa
	if _, err := s.db.Exec("VACUUM INTO ?", path); err != nil {
		fail(w, 500, err.Error())
		return
	}
	s.auditLog(r, "backup", "system", 0)
	sendJSON(w, 200, map[string]string{"file": path, "ok": "zaxira yaratildi"})
}