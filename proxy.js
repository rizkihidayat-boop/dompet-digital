import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";

// Penjaga halaman (di Next 16 namanya "proxy", dulu "middleware").
// Belum login => dialihkan ke /login. Sudah login tapi buka /login => dialihkan ke /.
// Ini cuma pengaman kenyamanan; keamanan data yang sebenarnya ada di RLS database.
export async function proxy(request) {
  let respons = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(daftar) {
          // Token yang diperbarui Supabase ditulis ke request dan respons
          daftar.forEach(({ name, value }) => request.cookies.set(name, value));
          respons = NextResponse.next({ request });
          daftar.forEach(({ name, value, options }) => respons.cookies.set(name, value, options));
        },
      },
    }
  );

  // getClaims memeriksa token (dan memperbaruinya kalau perlu) tanpa selalu bertanya ke server
  const { data } = await supabase.auth.getClaims();
  const sudahLogin = !!data?.claims;
  const diLogin = request.nextUrl.pathname === "/login";

  if (!sudahLogin && !diLogin) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  if (sudahLogin && diLogin) {
    return NextResponse.redirect(new URL("/", request.url));
  }
  return respons;
}

export const config = {
  // Semua halaman kecuali file statis dan file PWA
  matcher: ["/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|icons/|.*\\.(?:png|jpg|jpeg|svg|ico|webp)$).*)"],
};
