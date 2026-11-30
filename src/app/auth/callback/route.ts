import type { EmailOtpType } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const ALLOWED_OTP_TYPES = new Set<EmailOtpType>([
  "email",
  "magiclink",
  "signup",
  "recovery",
  "invite",
  "email_change",
]);

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const tokenHash = sp.get("token_hash");
  const typeParam = sp.get("type") as EmailOtpType | null;
  const code = sp.get("code");
  const returnToRaw = sp.get("returnTo") ?? "/my";

  // 오픈 리다이렉트 방지: 내부 상대 경로만 허용
  const returnTo =
    returnToRaw.startsWith("/") && !returnToRaw.startsWith("//") ? returnToRaw : "/my";

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.redirect(new URL(`/login?returnTo=${encodeURIComponent(returnTo)}`, req.url));
  }

  // 1) Cross-device / cross-browser 매직링크 (PKCE 쿠키 불필요)
  if (tokenHash && typeParam && ALLOWED_OTP_TYPES.has(typeParam)) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: typeParam,
    });
    if (!error) {
      return NextResponse.redirect(new URL(returnTo, req.url));
    }
    return NextResponse.redirect(
      new URL(
        `/login?returnTo=${encodeURIComponent(returnTo)}&error=link_expired`,
        req.url
      )
    );
  }

  // 2) 기존 PKCE code 방식 하위 호환
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(new URL(returnTo, req.url));
    }
    return NextResponse.redirect(
      new URL(
        `/login?returnTo=${encodeURIComponent(returnTo)}&error=cross_device`,
        req.url
      )
    );
  }

  return NextResponse.redirect(
    new URL(`/login?returnTo=${encodeURIComponent(returnTo)}&error=invalid_link`, req.url)
  );
}
