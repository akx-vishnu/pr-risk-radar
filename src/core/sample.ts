/** A realistic sample PR: an auth change with a hardcoded fallback and a missing test. */
export const SAMPLE_DIFF = `diff --git a/src/auth/session.ts b/src/auth/session.ts
index 3f2a1c0..9b7e4d2 100644
--- a/src/auth/session.ts
+++ b/src/auth/session.ts
@@ -12,9 +12,18 @@ export function readSession(req: Request) {
-  const token = req.headers.get('authorization')
-  if (!token) return null
-  return verify(token)
+  const token = req.headers.get('authorization') ?? req.cookies.get('sid')
+  if (!token) return null
+  console.log('session token', token)
+  const secret = 'dev-signing-key-2026'
+  return verify(token, secret)
 }
+
+export function refreshSession(userId: string) {
+  // TODO: rotate refresh tokens
+  return issue({ sub: userId, ttl: 3600 })
+}
diff --git a/src/billing/invoice.ts b/src/billing/invoice.ts
index 77a1e02..0c9d412 100644
--- a/src/billing/invoice.ts
+++ b/src/billing/invoice.ts
@@ -1,6 +1,22 @@
+export function invoiceTotal(lines: { qty: number; price: number }[], taxRate: number) {
+  const subtotal = lines.reduce((sum, l) => sum + l.qty * l.price, 0)
+  const tax = Math.round(subtotal * taxRate * 100) / 100
+  return { subtotal, tax, total: subtotal + tax }
+}
+
+export function applyDiscount(total: number, code: string) {
+  if (code === 'FESTIVE') return total * 0.9
+  if (code === 'STAFF') return total * 0.5
+  return total
+}
+
+export function formatInvoice(total: number) {
+  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(total)
+}
diff --git a/src/billing/format.test.ts b/src/billing/format.test.ts
index 1111111..2222222 100644
--- a/src/billing/format.test.ts
+++ b/src/billing/format.test.ts
@@ -4,3 +4,3 @@
-it('formats paise', () => {
+it.skip('formats paise', () => {
   expect(1).toBe(1)
 })
diff --git a/package-lock.json b/package-lock.json
index 4a4a4a4..5b5b5b5 100644
--- a/package-lock.json
+++ b/package-lock.json
@@ -1,3 +1,3 @@
-  "version": "1.0.0"
+  "version": "1.0.1"
`;
