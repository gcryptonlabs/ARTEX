package main

import (
	"net/http/httptest"
	"strings"
	"testing"
	"testing/fstest"
)

func TestPreview(t *testing.T) {
	tree := fstest.MapFS{
		"404.html":        {Data: []byte("Страница не найдена")},
		"index.html":      {Data: []byte("Обзор")},
		"page/index.html": {Data: []byte("Задачи")},
		"api/status":      {Data: []byte("must not be served")},
		"assets/file.js":  {Data: []byte("ok")},
	}
	handler := preview(tree)
	for _, tt := range []struct {
		method, url string
		code        int
		content     string
	}{
		{"GET", "/", 200, "Обзор"},
		{"GET", "/page/", 200, "Задачи"},
		{"HEAD", "/page/", 200, ""},
		{"GET", "/assets/file.js", 200, "ok"},
		{"GET", "/assets/", 404, ""},
		{"GET", "/api/status", 404, ""},
		{"GET", "/foo/../api/status", 404, ""},
		{"POST", "/page/", 405, ""},
		{"GET", "/missing", 404, "Страница не найдена"},
	} {
		w := httptest.NewRecorder()
		handler.ServeHTTP(w, httptest.NewRequest(tt.method, tt.url, nil))
		if w.Code != tt.code || ((tt.code == 200 || tt.content != "") && w.Body.String() != tt.content) {
			t.Errorf("%s %s returned %d %q", tt.method, tt.url, w.Code, w.Body.String())
		}
		if !strings.Contains(w.Header().Get("Content-Security-Policy"), "connect-src 'self';") {
			t.Error("missing same-origin constraint")
		}
	}
}
