"""HTTP transport for strictly local emulator calls."""
import urllib.request


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


local_http = urllib.request.build_opener(urllib.request.ProxyHandler({}), _NoRedirect())
