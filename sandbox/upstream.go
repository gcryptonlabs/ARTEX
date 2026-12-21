package sandbox

import (
	"bufio"
	"context"
	"crypto/rand"
	"encoding/hex"
	"fmt"
	"net"
	"net/http"
	"net/url"
	"strings"
	"time"

	"golang.org/x/net/proxy"
)

// UpstreamDialer returns a DialContext that routes TCP connections through the
// upstream proxy named by raw. Supported schemes: socks5, socks5h, http, https
// in the form scheme://[user:pass@]host:port. For a SOCKS5 upstream WITHOUT
// explicit credentials a fresh random username/password is used per connection,
// so an isolating upstream (e.g. Tor with IsolateSOCKSAuth) assigns a new
// circuit/exit IP on every dial, giving dynamic source-IP rotation. A flaky
// circuit is retried across several exits and, as a last resort, the dial falls
// back to a direct connection so a worker request is never blocked by the
// upstream. Returns (nil, nil) when raw is empty.
func UpstreamDialer(raw string) (func(ctx context.Context, network, addr string) (net.Conn, error), error) {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return nil, nil
	}
	u, err := url.Parse(raw)
	if err != nil {
		return nil, fmt.Errorf("parse upstream: %w", err)
	}
	if u.Host == "" {
		return nil, fmt.Errorf("upstream: missing host")
	}
	host := u.Host
	var user, pass string
	explicit := false
	if u.User != nil {
		user = u.User.Username()
		pass, _ = u.User.Password()
		explicit = true
	}
	base := &net.Dialer{Timeout: 20 * time.Second, KeepAlive: 30 * time.Second}

	switch strings.ToLower(u.Scheme) {
	case "socks5", "socks5h":
		return func(ctx context.Context, network, addr string) (net.Conn, error) {
			var lastErr error
			// Try several fresh circuits: with random per-connection SOCKS auth
			// each attempt gets a new Tor circuit/exit, so a dead exit is retried
			// rather than failing the worker request.
			for attempt := 0; attempt < 3; attempt++ {
				auth := &proxy.Auth{User: user, Password: pass}
				if !explicit {
					auth.User = randToken()
					auth.Password = randToken()
				}
				d, derr := proxy.SOCKS5("tcp", host, auth, base)
				if derr != nil {
					lastErr = derr
					continue
				}
				var c net.Conn
				if cd, ok := d.(proxy.ContextDialer); ok {
					c, derr = cd.DialContext(ctx, network, addr)
				} else {
					c, derr = d.Dial(network, addr)
				}
				if derr == nil {
					return c, nil
				}
				lastErr = derr
			}
			// Direct fallback: never block the worker because the upstream is flaky.
			if c, derr := base.DialContext(ctx, network, addr); derr == nil {
				return c, nil
			}
			return nil, lastErr
		}, nil
	case "http", "https":
		return func(ctx context.Context, network, addr string) (net.Conn, error) {
			c, derr := base.DialContext(ctx, "tcp", host)
			if derr != nil {
				return nil, derr
			}
			req := &http.Request{Method: http.MethodConnect, URL: &url.URL{Opaque: addr}, Host: addr, Header: make(http.Header)}
			if explicit {
				req.SetBasicAuth(user, pass)
			}
			if werr := req.Write(c); werr != nil {
				c.Close()
				return nil, werr
			}
			resp, rerr := http.ReadResponse(bufio.NewReader(c), req)
			if rerr != nil {
				c.Close()
				return nil, rerr
			}
			if resp.StatusCode != http.StatusOK {
				c.Close()
				return nil, fmt.Errorf("upstream CONNECT: %s", resp.Status)
			}
			return c, nil
		}, nil
	default:
		return nil, fmt.Errorf("upstream: unsupported scheme %q", u.Scheme)
	}
}

func randToken() string {
	b := make([]byte, 8)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}
