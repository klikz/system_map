package main

// odoo.go — Odoo XML-RPC orqali modellar/field'larni avto-import
// Minimal XML-RPC mijoz (stdlib): methodCall/methodResponse, string/int/bool/array/struct

import (
	"bytes"
	"encoding/json"
	"encoding/xml"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"
)

// ---------- XML-RPC marshal ----------

func xmlEscape(s string) string {
	var b bytes.Buffer
	xml.EscapeText(&b, []byte(s))
	return b.String()
}

func marshalValue(v any) string {
	switch x := v.(type) {
	case string:
		return "<value><string>" + xmlEscape(x) + "</string></value>"
	case int:
		return fmt.Sprintf("<value><int>%d</int></value>", x)
	case bool:
		if x {
			return "<value><boolean>1</boolean></value>"
		}
		return "<value><boolean>0</boolean></value>"
	case []any:
		var sb strings.Builder
		sb.WriteString("<value><array><data>")
		for _, item := range x {
			sb.WriteString(marshalValue(item))
		}
		sb.WriteString("</data></array></value>")
		return sb.String()
	case map[string]any:
		var sb strings.Builder
		sb.WriteString("<value><struct>")
		for k, val := range x {
			sb.WriteString("<member><name>" + xmlEscape(k) + "</name>" + marshalValue(val) + "</member>")
		}
		sb.WriteString("</struct></value>")
		return sb.String()
	default:
		return fmt.Sprintf("<value><string>%s</string></value>", xmlEscape(fmt.Sprint(v)))
	}
}

func marshalRequest(method string, params []any) string {
	var sb strings.Builder
	sb.WriteString(`<?xml version="1.0"?>`)
	sb.WriteString("<methodCall>")
	sb.WriteString("<methodName>" + xmlEscape(method) + "</methodName>")
	sb.WriteString("<params>")
	for _, p := range params {
		sb.WriteString("<param>" + marshalValue(p) + "</param>")
	}
	sb.WriteString("</params></methodCall>")
	return sb.String()
}

// ---------- XML-RPC unmarshal ----------

type rpcValue struct {
	XMLName xml.Name
	Chardata string     `xml:",chardata"`
	Children []rpcValue `xml:",any"`
}

func parseValue(dec *xml.Decoder) (any, error) {
	for {
		tok, err := dec.Token()
		if err != nil {
			return nil, err
		}
		if se, ok := tok.(xml.StartElement); ok {
			switch se.Name.Local {
			case "value":
				return parseInnerValue(dec)
			case "name":
				var s string
				dec.DecodeElement(&s, &se)
				return s, nil
			}
		}
	}
}

func parseInnerValue(dec *xml.Decoder) (any, error) {
	for {
		tok, err := dec.Token()
		if err != nil {
			return nil, err
		}
		switch se := tok.(type) {
		case xml.StartElement:
			switch se.Name.Local {
			case "string", "i4", "int", "dateTime.iso8601", "double":
				var s string
				dec.DecodeElement(&s, &se)
				return s, nil
			case "boolean":
				var s string
				dec.DecodeElement(&s, &se)
				return s == "1" || strings.EqualFold(s, "true"), nil
			case "nil":
				return nil, nil
			case "array":
				return parseArray(dec, &se)
			case "struct":
				return parseStruct(dec, &se)
			}
		case xml.EndElement:
			return nil, nil
		}
	}
}

func parseArray(dec *xml.Decoder, se *xml.StartElement) (any, error) {
	out := []any{}
	for {
		tok, err := dec.Token()
		if err != nil {
			return nil, err
		}
		switch e := tok.(type) {
		case xml.StartElement:
			if e.Name.Local == "value" {
				v, err := parseInnerValue(dec)
				if err != nil {
					return nil, err
				}
				out = append(out, v)
			} else if e.Name.Local == "data" {
				continue
			}
		case xml.EndElement:
			if e.Name.Local == "array" || e.Name.Local == "data" {
				return out, nil
			}
		}
	}
}

func parseStruct(dec *xml.Decoder, se *xml.StartElement) (any, error) {
	out := map[string]any{}
	var curName string
	for {
		tok, err := dec.Token()
		if err != nil {
			return nil, err
		}
		switch e := tok.(type) {
		case xml.StartElement:
			switch e.Name.Local {
			case "member":
				curName = ""
			case "name":
				var s string
				dec.DecodeElement(&s, &e)
				curName = s
			case "value":
				v, err := parseInnerValue(dec)
				if err != nil {
					return nil, err
				}
				out[curName] = v
			}
		case xml.EndElement:
			if e.Name.Local == "struct" {
				return out, nil
			}
		}
	}
}

func xmlrpcCall(baseURL, method string, params []any) (any, error) {
	body := marshalRequest(method, params)
	client := &http.Client{Timeout: 60 * time.Second}
	resp, err := client.Post(strings.TrimRight(baseURL, "/")+"/xmlrpc/2/object",
		"text/xml", strings.NewReader(body))
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	data, err := io.ReadAll(resp.Body)
	if err != nil {
		return nil, err
	}
	dec := xml.NewDecoder(bytes.NewReader(data))
	for {
		tok, err := dec.Token()
		if err != nil {
			return nil, fmt.Errorf("javob o'qilmadi: %v", err)
		}
		if se, ok := tok.(xml.StartElement); ok {
			switch se.Name.Local {
			case "fault":
				return nil, errors.New("Odoo xato: " + faultString(dec))
			case "value":
				return parseInnerValue(dec)
			}
		}
	}
}

func faultString(dec *xml.Decoder) string {
	v, err := parseValue(dec)
	if err != nil {
		return "noma'lum xato"
	}
	if m, ok := v.(map[string]any); ok {
		if fa, ok := m["faultString"].(string); ok {
			return fa
		}
	}
	return fmt.Sprint(v)
}

// ---------- Odoo endpoint'lari ----------

type odooCreds struct {
	URL      string `json:"url"`
	DB       string `json:"db"`
	Login    string `json:"login"`
	Password string `json:"password"`
}

func (c odooCreds) validate() error {
	if clean(c.URL) == "" || clean(c.DB) == "" || clean(c.Login) == "" {
		return errors.New("url, db va login kerak")
	}
	if !strings.HasPrefix(c.URL, "http") {
		return errors.New("url http:// yoki https:// bilan boshlanishi kerak")
	}
	return nil
}

// check — modellar ro'yxatini olish (preview)
func (s *Server) odooCheck(w http.ResponseWriter, r *http.Request) {
	var c odooCreds
	if err := decode(r, &c); err != nil {
		fail(w, 400, "nota'g'ri so'rov")
		return
	}
	if err := c.validate(); err != nil {
		fail(w, 400, err.Error())
		return
	}
	res, err := xmlrpcCall(c.URL, "execute_kw", []any{
		c.DB, c.Login, c.Password,
		"ir.model", "search_read",
		[]any{[]any{}}, // bo'sh domain
		map[string]any{"fields": []any{"model", "name"}, "limit": float64(2000)},
	})
	if err != nil {
		fail(w, 502, err.Error())
		return
	}
	models := parseModelList(res)
	sendJSON(w, 200, map[string]any{"models": models})
}

func parseModelList(res any) []map[string]any {
	out := []map[string]any{}
	rows, ok := res.([]any)
	if !ok {
		return out
	}
	for _, row := range rows {
		m, ok := row.(map[string]any)
		if !ok {
			continue
		}
		out = append(out, map[string]any{
			"model": str(m["model"]), "name": str(m["name"]),
		})
	}
	return out
}

func str(v any) string {
	if s, ok := v.(string); ok {
		return s
	}
	return ""
}

// import — tanlangan modellar uchun store'larni yaratish
func (s *Server) odooImport(w http.ResponseWriter, r *http.Request) {
	var req struct {
		odooCreds
		SystemName string   `json:"system_name"`
		Models     []string `json:"models"`
	}
	if err := decode(r, &req); err != nil {
		fail(w, 400, "nota'g'ri so'rov")
		return
	}
	if err := req.validate(); err != nil {
		fail(w, 400, err.Error())
		return
	}
	if len(req.Models) == 0 {
		fail(w, 400, "kamida bitta model tanlang")
		return
	}

	// Tizimni topish yoki yaratish
	sysName := orDefault(req.SystemName, "Odoo")
	var sysID int
	err := s.db.QueryRow("SELECT id FROM systems WHERE name=?", sysName).Scan(&sysID)
	if err != nil {
		res, err2 := s.db.Exec("INSERT INTO systems(name,kind,color,description,created_by) VALUES(?, 'system', '#8b5cf6', 'Odoo ERP (avto-import)', ?)",
			sysName, userFromCtx(r).ID)
		if err2 != nil {
			fail(w, 500, err2.Error())
			return
		}
		id64, err2 := res.LastInsertId()
		if err2 != nil {
			fail(w, 500, err2.Error())
			return
		}
		sysID = int(id64)
	}

	created := 0
	for _, model := range req.Models {
		// Field'larni olish
		fieldsRes, err := xmlrpcCall(req.URL, "execute_kw", []any{
			req.DB, req.Login, req.Password,
			"ir.model.fields", "search_read",
			[]any{[]any{[]any{"model", "=", model}}},
			map[string]any{"fields": []any{"name", "ttype", "relation"}, "limit": float64(500)},
		})
		if err != nil {
			continue // bu modelni o'tkazib yuboramiz
		}
		keyFields := []map[string]any{}
		if rows, ok := fieldsRes.([]any); ok {
			for _, row := range rows {
				m, ok := row.(map[string]any)
				if !ok {
					continue
				}
				f := map[string]any{"name": str(m["name"]), "type": str(m["ttype"])}
				if rel := str(m["relation"]); rel != "" {
					f["relation"] = rel
				}
				keyFields = append(keyFields, f)
			}
		}
		kfJSON, _ := json.Marshal(keyFields)
		// Store yaratish (ref = texnik model nomi)
		var exists int
		s.db.QueryRow("SELECT id FROM data_stores WHERE system_id=? AND ref=?", sysID, model).Scan(&exists)
		if exists > 0 {
			s.db.Exec("UPDATE data_stores SET name=?, key_fields=?, updated_at=datetime('now') WHERE id=?",
				model, string(kfJSON), exists)
		} else {
			s.db.Exec("INSERT INTO data_stores(system_id,name,kind,ref,key_fields,description,created_by) VALUES(?,?,'model',?,?,?,?)",
				sysID, model, model, string(kfJSON), "Odoo avto-import", userFromCtx(r).ID)
		}
		created++
	}
	s.auditLog(r, "odoo_import", "system", sysID)
	sendJSON(w, 200, map[string]any{"ok": "import tugadi", "created": created, "system_id": sysID})
}