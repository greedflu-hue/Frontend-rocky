export function PasswordStrength({ password, className }: { password: string; className?: string }) {
  const short = password.length < 8;
  const score = short ? 0 : 1 + [password.length >= 12, /\p{L}/u.test(password) && /\d/.test(password), /[^\p{L}\p{M}\p{N}]/u.test(password)].filter(Boolean).length;
  return <div className={className}>
    <meter className="w-full" min={0} max={4} low={2} high={3} optimum={4} value={score} aria-label="ความแข็งแรงของรหัสผ่าน" />
    <span>{short ? 'ยังสั้นเกินไป' : `ความแข็งแรง: ${['อ่อน', 'พอใช้', 'ดี', 'แข็งแรง'][score - 1]}`}</span>
  </div>;
}
