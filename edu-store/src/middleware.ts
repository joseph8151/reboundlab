import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/** 사이트 닫힘 화면. SITE_OPEN=1 환경변수를 넣으면 다시 열립니다. 관리자·로그인 경로는 계속 열려 있습니다. */
function closedResponse() {
  const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>박선생</title></head><body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#fbf7f1;color:#4a1c28;font-family:'Noto Serif KR',serif;text-align:center"><div><p style="font-size:28px;font-weight:700;margin:0">박선생</p><p style="margin:14px 0 0;font-size:15px;color:#7a5a62">현재 홈페이지 운영을 잠시 중단했습니다.</p></div></body></html>`;
  return new NextResponse(html, { status: 503, headers: { "content-type": "text/html; charset=utf-8", "retry-after": "86400", "x-robots-tag": "noindex, nofollow", "cache-control": "no-store" } });
}

/** Supabase 로그인 세션 쿠키를 요청마다 갱신하고, 보호된 경로를 확인합니다. */
export async function middleware(request: NextRequest) {
  const closed = process.env.SITE_OPEN !== "1";
  const { pathname: path } = request.nextUrl;
  const staff = ["/admin", "/login", "/auth", "/api/admin"].some((p) => path.startsWith(p));
  if (closed && !staff) return closedResponse();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey || url.includes("xxxx")) return NextResponse.next();

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (toSet) => {
        toSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname, search } = request.nextUrl;
  const needsLogin = ["/admin"].some((p) => pathname.startsWith(p));
  if (needsLogin && !user) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.search = `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(loginUrl);
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|robots.txt|.*\\.(?:png|jpg|jpeg|svg|webp)$).*)"],
};
