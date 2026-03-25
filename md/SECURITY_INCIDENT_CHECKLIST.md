# Security Incident Response - Jan 20, 2026

## Incident Summary
- **Time**: 23:45 - 00:30 (30 minute window)
- **Volume**: 25,000 POST requests to `/api/auth/verify`
- **Source**: Single local IP address
- **Type**: Brute force verification code attack

## Immediate Actions Required

### 1. Check Database for Breaches
Run this SQL query to find any successful verifications during the attack window:

```sql
SELECT
  id,
  email,
  emailVerified,
  createdAt
FROM users
WHERE emailVerified >= '2026-01-19 23:45:00'
  AND emailVerified <= '2026-01-20 00:30:00'
ORDER BY emailVerified DESC;
```

**If you find ANY successful verifications during this window**:
- Immediately lock those accounts
- Reset their passwords
- Review any actions they took
- Check if they submitted closures or modified data

### 2. Identify the Attacker

Check your authentication logs for the user who was logged in during this time:

```sql
SELECT
  u.id,
  u.email,
  u.createdAt,
  u.emailVerified,
  s.createdAt as session_created
FROM sessions s
JOIN users u ON s.userId = u.id
WHERE s.createdAt <= '2026-01-20 00:30:00'
  AND s.expiresAt >= '2026-01-19 23:45:00'
ORDER BY s.createdAt DESC;
```

### 3. Check Cloudflare Logs

In Cloudflare:
1. Go to Analytics > Security > Events
2. Filter by:
   - Time range: Jan 19 23:45 - Jan 20 00:30
   - Path: `/api/auth/verify`
3. Look for:
   - IP address
   - User agent
   - Response codes (200 = success, 400 = failure, 429 = rate limited)

**Critical**: How many returned 200 (success) vs 400 (invalid code)?

### 4. Review Attack Pattern

Check if this was:
- ✅ **Brute force** - trying to guess verification codes
- ✅ **Replay attack** - replaying old valid codes
- ✅ **Exploit testing** - probing for vulnerabilities
- ⚠️ **Distributed attack** - multiple IPs/serverless instances

---

## Risk Assessment

### Low Risk (Likely)
- **25k attempts to guess a 6-digit code**: 2.5% chance of success
- **Codes expire after 15 minutes**: Old codes won't work
- **Timing-safe comparison**: No timing attack possible
- **Requires authentication**: Attacker needed a valid account

### Medium Risk
- If they had multiple accounts and multiple active codes
- If they somehow knew partial code information
- If there's a code generation weakness

### High Risk (Check Immediately!)
- If ANY verifications succeeded during this window
- If they got access to an admin account
- If they modified data or submitted malicious closures

---

## Immediate Fixes Needed

### 1. Persistent Rate Limiting (HIGH PRIORITY)

Your current in-memory rate limiting doesn't work with serverless/multi-instance deployments.

**Options**:
1. **Cloudflare Rate Limiting** (Easiest - already in your stack)
2. **Upstash Redis** (Free tier: 10K commands/day)
3. **Database-based** (Use existing Postgres)

### 2. Stricter Verification Limits

Current: 5 attempts per 15 minutes per IP
**Recommended**:
- 3 attempts per 15 minutes per IP
- 5 attempts total per user (lock account after)
- Exponential backoff after each failure

### 3. Account-Level Protection

Add per-user attempt tracking (not just IP):
- Lock verification after 10 failed attempts per account
- Require password re-entry after 5 failed attempts
- Auto-invalidate code after 3 wrong attempts

### 4. Monitoring & Alerts

Set up alerts for:
- More than 100 requests to auth endpoints in 5 minutes
- More than 10 failed verifications from single IP
- Any verification success after multiple failures

---

## Long-Term Security Improvements

1. **CAPTCHA on verification** - Add after 2 failed attempts
2. **IP reputation checking** - Block known VPNs/proxies
3. **Email alerts** - Notify users of failed verification attempts
4. **Two-factor authentication** - Add TOTP as option
5. **Session fingerprinting** - Detect session hijacking
6. **Audit logging** - Log all auth attempts to database

---

## Questions to Answer

1. ✅ Check DB: Did ANY verifications succeed during attack window?
2. ✅ Check Cloudflare: What was the response code distribution?
3. ✅ Identify: Which user account was logged in during attack?
4. ✅ Check: Did this user create their account recently (possible fake account)?
5. ✅ Review: Has this IP attacked before?
6. ✅ Investigate: Is this a local Guernsey IP or VPN/proxy?

---

## Decision Tree

```
Did any verifications succeed?
├─ YES → CRITICAL
│   ├─ Lock affected accounts immediately
│   ├─ Review all actions taken by those accounts
│   ├─ Check for data exfiltration
│   ├─ Consider involving authorities
│   └─ Public disclosure if user data compromised
│
└─ NO → MEDIUM
    ├─ Still a vulnerability (rate limit bypass)
    ├─ Implement persistent rate limiting
    ├─ Block attacking IP at Cloudflare level
    ├─ Monitor for repeat attempts
    └─ Consider if this is reconnaissance for future attack
```

---

**Next Steps**:
1. Run the SQL queries above
2. Check Cloudflare Analytics for success rate
3. Report findings
4. Implement persistent rate limiting (see fixes below)
