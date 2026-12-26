package main

// auth.go — parol (PBKDF2) va JWT (HS256, qo'lda, stdlib bilan)

import (
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"database/sql"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"time"

	"golang.org/x/crypto/pbkdf2"
)

var jwtSecret []byte

const (
	pbkdf2Iters = 120_000
	tokenTTL    = 7 * 24 * time.Hour
)

func init() {
	// Secret: secret.key faylida saqlanadi (birinchi ishga tushishda yaratiladi)
	path := filepath.Join(".", "secret.key")
	data, err := os.ReadFile(path)
	if err != nil {
		buf := make([]byte, 32)
		if _, err2 := rand.Read(buf); err2 != nil {
			panic(err2)
		}
		if err3 := os.WriteFile(path, buf, 0600); err3 != nil {
			panic(err3)
		}
		data = buf
	}
	jwtSecret = data
}

// ---- parol ----

func hashPassword(password string) (string, error) {
	salt := make([]byte, 16)
	if _, err := rand.Read(salt); err != nil {
		return "", err
	}
	key := pbkdf2.Key([]byte(password), salt, pbkdf2Iters, 32, sha256.New)
	return fmt.Sprintf("pbkdf2$%d$%s$%s", pbkdf2Iters,
		base64.RawStdEncoding.EncodeToString(salt),
		base64.RawStdEncoding.EncodeToString(key)), nil
}

func checkPassword(password, encoded string) bool {
	parts := strings.Split(encoded, "$")
	if len(parts) != 4 {
		return false
	}
	salt, err := base64.RawStdEncoding.DecodeString(parts[2])
	if err != nil {
		return false
	}
	want, err := base64.RawStdEncoding.DecodeString(parts[3])
	if err != nil {
		return false
	}
	got := pbkdf2.Key([]byte(password), salt, pbkdf2Iters, 32, sha256.New)
	return subtle.ConstantTimeCompare(got, want) == 1
}

func (s *Server) verifyLogin(username, password string) (*User, error) {
	var u User
	var hash string
	var mc int
	err := s.db.QueryRow(
		"SELECT id, username, role, password_hash, must_change FROM users WHERE username=?",
		username).Scan(&u.ID, &u.Username, &u.Role, &hash, &mc)
	if err != nil {
		return nil, err
	}
	if !checkPassword(password, hash) {
		return nil, errors.New("parol xato")
	}
	u.MustChange = mc == 1
	return &u, nil
}

// ---- JWT HS256 (minimal, stdlib) ----

func b64url(b []byte) string { return base64.RawURLEncoding.EncodeToString(b) }

func signToken(u *User) (string, error) {
	head := b64url([]byte(`{"alg":"HS256","typ":"JWT"}`))
	payload, _ := json.Marshal(map[string]any{
		"uid": u.ID, "sub": u.Username, "role": u.Role, "mc": u.MustChange,
		"exp": time.Now().Add(tokenTTL).Unix(),
	})
	signing := head + "." + b64url(payload)
	mac := hmac.New(sha256.New, jwtSecret)
	mac.Write([]byte(signing))
	return signing + "." + b64url(mac.Sum(nil)), nil
}

func verifyToken(token string, db *sql.DB) (*User, error) {
	parts := strings.Split(token, ".")
	if len(parts) != 3 {
		return nil, errors.New("token shakli xato")
	}
	signing := parts[0] + "." + parts[1]
	mac := hmac.New(sha256.New, jwtSecret)
	mac.Write([]byte(signing))
	if !hmac.Equal([]byte(parts[2]), []byte(b64url(mac.Sum(nil)))) {
		return nil, errors.New("imzo xato")
	}
	payload, err := base64.RawURLEncoding.DecodeString(parts[1])
	if err != nil {
		return nil, err
	}
	var claims struct {
		UID  int    `json:"uid"`
		Sub  string `json:"sub"`
		Role string `json:"role"`
		MC   bool   `json:"mc"`
		Exp  int64  `json:"exp"`
	}
	if err := json.Unmarshal(payload, &claims); err != nil {
		return nil, err
	}
	if time.Now().Unix() > claims.Exp {
		return nil, errors.New("muddati tugagan")
	}
	return &User{ID: claims.UID, Username: claims.Sub, Role: claims.Role, MustChange: claims.MC}, nil
}