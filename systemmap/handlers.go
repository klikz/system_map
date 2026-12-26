package main

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"io"
	"log"
	"net/http"
	"strconv"
	"strings"
	"time"
)

type Server struct {
	db *sql.DB
}

// ---------- modellar ----------

type User struct {
	ID         int    `json:"id"`
	Username   string `json:"username"`
	Role       string `json:"role"`
	MustChange bool   `json:"must_change"`
}

type System struct {
	ID          int     `json:"id"`
	Name        string  `json:"name"`
	Kind        string  `json:"kind"` // system|database|api|service
	Color       string  `json:"color"`
	Description string  `json:"description"`
	PosX        float64 `json:"pos_x"`
	PosY        float64 `json:"pos_y"`
	CreatedAt   string  `json:"created_at"`
	UpdatedAt   string  `json:"updated_at"`
}

type Store struct {
	ID            int             `json:"id"`
	SystemID      int             `json:"system_id"`
	Name          string          `json:"name"`
	Kind          string          `json:"kind"` // model|table|endpoint|file|queue|report
	Ref           string          `json:"ref"`
	KeyFieldsJSON json.RawMessage `json:"key_fields"`
	Description   string          `json:"description"`
	PosX          float64         `json:"pos_x"`
	PosY          float64         `json:"pos_y"`
}

type Connection struct {
	ID           int    `json:"id"`
	FromSystemID int    `json:"from_system_id"`
	ToSystemID   int    `json:"to_system_id"`
	FromStoreID  *int   `json:"from_store_id"`
	ToStoreID    *int   `json:"to_store_id"`
	Label        string `json:"label"`
	Direction    string `json:"direction"` // one-way|two-way
	Protocol     string `json:"protocol"`
	Format       string `json:"format"`
	Schedule     string `json:"schedule"`
	Transform    string `json:"transform"`
	Description  string `json:"description"`
	ApiURL       string `json:"api_url"`  // request shabloni, masalan: https://.../api/products?workshop_id=:id
	AuthNote     string `json:"auth_note"` // auth izohi, masalan: "Bearer Token"
	ApiMethod    string `json:"api_method"`  // GET/POST/PUT/...
	ApiHeaders   string `json:"api_headers"` // qo'shimcha header'lar
	ApiBody      string `json:"api_body"`    // request body (JSON example)
	ApiRespFields string `json:"api_response_fields"` // JSON: qaytuvchi field'lar [{name,note}]
}

// ---------- migratsiya va seed ----------

func migrate(db *sql.DB) error {
	schema := `
CREATE TABLE IF NOT EXISTS users (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	username TEXT NOT NULL UNIQUE,
	password_hash TEXT NOT NULL,
	role TEXT NOT NULL DEFAULT 'viewer',
	created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS systems (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	name TEXT NOT NULL,
	kind TEXT NOT NULL DEFAULT 'system',
	color TEXT NOT NULL DEFAULT '#22d3ee',
	description TEXT NOT NULL DEFAULT '',
	created_by INTEGER,
	created_at TEXT NOT NULL DEFAULT (datetime('now')),
	updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS data_stores (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	system_id INTEGER NOT NULL REFERENCES systems(id) ON DELETE CASCADE,
	name TEXT NOT NULL,
	kind TEXT NOT NULL DEFAULT 'model',
	ref TEXT NOT NULL DEFAULT '',
	key_fields TEXT NOT NULL DEFAULT '[]',
	description TEXT NOT NULL DEFAULT '',
	created_by INTEGER,
	created_at TEXT NOT NULL DEFAULT (datetime('now')),
	updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS connections (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	from_system_id INTEGER NOT NULL REFERENCES systems(id) ON DELETE CASCADE,
	to_system_id INTEGER NOT NULL REFERENCES systems(id) ON DELETE CASCADE,
	from_store_id INTEGER REFERENCES data_stores(id) ON DELETE SET NULL,
	to_store_id INTEGER REFERENCES data_stores(id) ON DELETE SET NULL,
	label TEXT NOT NULL DEFAULT '',
	direction TEXT NOT NULL DEFAULT 'one-way',
	protocol TEXT NOT NULL DEFAULT '',
	format TEXT NOT NULL DEFAULT '',
	schedule TEXT NOT NULL DEFAULT '',
	transform TEXT NOT NULL DEFAULT '',
	description TEXT NOT NULL DEFAULT '',
	created_by INTEGER,
	created_at TEXT NOT NULL DEFAULT (datetime('now')),
	updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS audit_log (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	user_id INTEGER,
	action TEXT NOT NULL,
	entity TEXT NOT NULL,
	entity_id INTEGER,
	created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS revisions (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	entity TEXT NOT NULL,
	entity_id INTEGER NOT NULL,
	user_id INTEGER,
	snapshot TEXT NOT NULL,
	created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_revisions_entity ON revisions(entity, entity_id);
CREATE TABLE IF NOT EXISTS annotations (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	x REAL NOT NULL DEFAULT 0,
	y REAL NOT NULL DEFAULT 0,
	text TEXT NOT NULL,
	color TEXT NOT NULL DEFAULT '#fbbf24',
	created_at TEXT NOT NULL DEFAULT (datetime('now'))
);`
	_, err := db.Exec(schema)
	if err != nil {
		return err
	}
	// Mavjud bazalarga ustun qo'shish (bo'lsa xato beradi — e'tiborsiz)
	db.Exec("ALTER TABLE users ADD COLUMN must_change INTEGER NOT NULL DEFAULT 0")
	db.Exec("ALTER TABLE connections ADD COLUMN api_url TEXT NOT NULL DEFAULT ''")
	db.Exec("ALTER TABLE connections ADD COLUMN auth_note TEXT NOT NULL DEFAULT ''")
	db.Exec("ALTER TABLE data_stores ADD COLUMN pos_x REAL NOT NULL DEFAULT 0")
	db.Exec("ALTER TABLE data_stores ADD COLUMN pos_y REAL NOT NULL DEFAULT 0")
	db.Exec("ALTER TABLE systems ADD COLUMN pos_x REAL NOT NULL DEFAULT 0")
	db.Exec("ALTER TABLE systems ADD COLUMN pos_y REAL NOT NULL DEFAULT 0")
	db.Exec("ALTER TABLE connections ADD COLUMN api_method TEXT NOT NULL DEFAULT ''")
	db.Exec("ALTER TABLE connections ADD COLUMN api_headers TEXT NOT NULL DEFAULT ''")
	db.Exec("ALTER TABLE connections ADD COLUMN api_body TEXT NOT NULL DEFAULT ''")
	db.Exec("ALTER TABLE connections ADD COLUMN api_response_fields TEXT NOT NULL DEFAULT '[]'")
	return nil
}

func seedAdmin(db *sql.DB) error {
	var n int
	err := db.QueryRow("SELECT COUNT(*) FROM users").Scan(&n)
	if err != nil {
		return err
	}
	if n == 0 {
		hash, err := hashPassword("admin123") // birinchi kirishdan keyin uzlash kerak!
		if err != nil {
			return err
		}
		_, err = db.Exec("INSERT INTO users(username,password_hash,role,must_change) VALUES(?,?,?,1)",
			"admin", hash, "admin")
		if err != nil {
			return err
		}
		log.Println("DIQQAT: boshlang'ich admin — login: admin / parol: admin123 (darhol uzlasting!)")
		return nil
	}
	// Default parol hali uzgartirilmagan foydalanuvchini majburiy uzlashga undash
	rows, err := db.Query("SELECT id, password_hash FROM users")
	if err != nil {
		return err
	}
	defer rows.Close()
	for rows.Next() {
		var id int
		var hash string
		if err := rows.Scan(&id, &hash); err != nil {
			continue
		}
		if checkPassword("admin123", hash) {
			db.Exec("UPDATE users SET must_change=1 WHERE id=?", id)
		}
	}
	return nil
}

func (s *Server) auditLog(r *http.Request, action, entity string, id int) {
	u := userFromCtx(r)
	uid := 0
	if u != nil {
		uid = u.ID
	}
	s.db.Exec("INSERT INTO audit_log(user_id,action,entity,entity_id) VALUES(?,?,?,?)",
		uid, action, entity, id)
}

// ---------- JSON yordamchi ----------

func newJSONEnc(w io.Writer) *json.Encoder { return json.NewEncoder(w) }

func decode(r *http.Request, v any) error { return json.NewDecoder(r.Body).Decode(v) }

func idFrom(r *http.Request) (int, error) { return strconv.Atoi(r.PathValue("id")) }

var errNotFound = errors.New("topilmadi")

// ---------- auth ----------

type ctxKey string

const userKey ctxKey = "user"

func (s *Server) login(w http.ResponseWriter, r *http.Request) {
	var body struct{ Username, Password string }
	if err := decode(r, &body); err != nil {
		fail(w, 400, "nota'g'ri so'rov")
		return
	}
	u, err := s.verifyLogin(clean(body.Username), body.Password)
	if err != nil {
		fail(w, 401, "login yoki parol xato")
		return
	}
	token, err := signToken(u)
	if err != nil {
		fail(w, 500, "token yaratib bo'lmadi")
		return
	}
	http.SetCookie(w, &http.Cookie{
		Name: "session", Value: token, Path: "/", HttpOnly: true,
		SameSite: http.SameSiteLaxMode, MaxAge: 7 * 24 * 3600,
	})
	sendJSON(w, 200, u)
}

func (s *Server) logout(w http.ResponseWriter, r *http.Request) {
	http.SetCookie(w, &http.Cookie{Name: "session", Value: "", Path: "/", MaxAge: -1})
	sendJSON(w, 200, map[string]string{"ok": "chiqildi"})
}

func (s *Server) me(w http.ResponseWriter, r *http.Request) {
	sendJSON(w, 200, userFromCtx(r))
}

func userFromCtx(r *http.Request) *User {
	u, _ := r.Context().Value(userKey).(*User)
	return u
}

func (s *Server) auth(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		u, err := s.userFromRequest(r)
		if err != nil {
			fail(w, 401, "avval tizimga kiring")
			return
		}
		next(w, r.WithContext(withUser(r.Context(), u)))
	}
}

func (s *Server) authAdmin(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		u, err := s.userFromRequest(r)
		if err != nil {
			fail(w, 401, "avval tizimga kiring")
			return
		}
		if u.Role != "admin" {
			fail(w, 403, "bu amal uchun admin huquqi kerak")
			return
		}
		next(w, r.WithContext(withUser(r.Context(), u)))
	}
}

func (s *Server) userFromRequest(r *http.Request) (*User, error) {
	token := ""
	if c, err := r.Cookie("session"); err == nil {
		token = c.Value
	}
	if token == "" {
		if h := r.Header.Get("Authorization"); strings.HasPrefix(h, "Bearer ") {
			token = strings.TrimPrefix(h, "Bearer ")
		}
	}
	if token == "" {
		return nil, errors.New("token yo'q")
	}
	return verifyToken(token, s.db)
}

func withUser(c context.Context, u *User) context.Context {
	return context.WithValue(c, userKey, u)
}

var _ = errors.New
var _ = log.Println
var _ = time.Second
