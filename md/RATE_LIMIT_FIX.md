# Rate Limiting Fix for Serverless/Multi-Instance Deployments

## Problem

Current rate limiting uses in-memory storage (`Map`), which doesn't work across:
- Multiple serverless function instances
- Server restarts
- Load-balanced worker processes

## Solution Options

### Option 1: Cloudflare Rate Limiting (RECOMMENDED - Easiest)

**Pros**:
- Already using Cloudflare
- No code changes needed
- Works at edge (before hitting your server)
- Free tier: 10,000 requests/month included

**Setup**:

1. Go to Cloudflare Dashboard → Security → WAF
2. Create Custom Rule:
   - **Name**: "Auth Verify Rate Limit"
   - **Expression**:
     ```
     (http.request.uri.path eq "/api/auth/verify" and http.request.method eq "POST")
     ```
   - **Action**: Rate Limit
   - **Rate**: 5 requests per 15 minutes
   - **Characteristics**: IP Address
   - **Action when exceeded**: Block for 15 minutes

3. Create additional rules for other auth endpoints:
   - `/api/auth/login` - 5 per 15 min
   - `/api/auth/register` - 3 per hour
   - `/api/auth/forgot-password` - 3 per hour

**Cost**: Free (up to 10K rate limit requests/month)

---

### Option 2: Upstash Redis (Good for Multi-Cloud)

**Pros**:
- Persistent across instances
- Fast (in-memory database)
- Free tier: 10,000 commands/day
- Works with any hosting platform

**Setup**:

1. Create free account at https://upstash.com
2. Create Redis database
3. Install package:
   ```bash
   npm install @upstash/redis
   ```

4. Add to `.env`:
   ```
   UPSTASH_REDIS_URL=https://your-db.upstash.io
   UPSTASH_REDIS_TOKEN=your-token
   ```

5. Update `src/lib/server/ratelimit.ts`:

```typescript
import { Redis } from '@upstash/redis';

const redis = new Redis({
  url: process.env.UPSTASH_REDIS_URL!,
  token: process.env.UPSTASH_REDIS_TOKEN!,
});

export async function checkRateLimit(
  identifier: string,
  config: RateLimitConfig
): Promise<{ allowed: boolean; remaining: number; resetAt: number }> {
  const key = `ratelimit:${identifier}`;
  const now = Date.now();
  const windowStart = now - config.windowMs;

  // Use Redis sorted set with timestamps
  // Remove old entries
  await redis.zremrangebyscore(key, 0, windowStart);

  // Count requests in current window
  const count = await redis.zcard(key);

  if (count >= config.maxRequests) {
    // Get oldest entry to calculate reset time
    const oldest = await redis.zrange(key, 0, 0, { withScores: true });
    const resetAt = oldest.length > 0
      ? oldest[0].score + config.windowMs
      : now + config.windowMs;

    return {
      allowed: false,
      remaining: 0,
      resetAt
    };
  }

  // Add current request
  await redis.zadd(key, { score: now, member: `${now}-${Math.random()}` });

  // Set expiry on key
  await redis.expire(key, Math.ceil(config.windowMs / 1000));

  return {
    allowed: true,
    remaining: config.maxRequests - count - 1,
    resetAt: now + config.windowMs
  };
}
```

**Cost**: Free tier sufficient for most apps

---

### Option 3: Database-Based Rate Limiting (No External Dependencies)

**Pros**:
- Uses existing Postgres database
- No additional services
- Fully controlled

**Cons**:
- Slower than Redis
- Increases database load
- Need to clean up old entries

**Setup**:

1. Create migration for rate_limits table:

```sql
CREATE TABLE rate_limits (
  identifier TEXT NOT NULL,
  window_start BIGINT NOT NULL,
  count INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (identifier, window_start)
);

CREATE INDEX idx_rate_limits_window ON rate_limits(window_start);
```

2. Update `src/lib/server/ratelimit.ts`:

```typescript
import { db } from './db';
import { sql } from 'drizzle-orm';

export async function checkRateLimit(
  identifier: string,
  config: RateLimitConfig
): Promise<{ allowed: boolean; remaining: number; resetAt: number }> {
  const now = Date.now();
  const windowStart = now - config.windowMs;
  const currentWindow = Math.floor(now / config.windowMs) * config.windowMs;

  // Clean up old entries (do this periodically, not every request)
  if (Math.random() < 0.01) { // 1% of requests
    await db.execute(sql`
      DELETE FROM rate_limits
      WHERE window_start < ${windowStart}
    `);
  }

  // Get or create current window count
  const result = await db.execute(sql`
    INSERT INTO rate_limits (identifier, window_start, count)
    VALUES (${identifier}, ${currentWindow}, 1)
    ON CONFLICT (identifier, window_start)
    DO UPDATE SET count = rate_limits.count + 1
    RETURNING count
  `);

  const count = result.rows[0]?.count || 1;
  const allowed = count <= config.maxRequests;
  const remaining = Math.max(0, config.maxRequests - count);
  const resetAt = currentWindow + config.windowMs;

  return { allowed, remaining, resetAt };
}
```

**Cost**: Free (uses existing database)

---

## Recommended Approach

**For roads.gg**: Use **Cloudflare Rate Limiting** (Option 1)

**Why**:
1. You're already using Cloudflare
2. Zero code changes
3. Protects at the edge (saves server resources)
4. No database overhead
5. Free for your traffic volume

**Backup**: If Cloudflare limits are exceeded, implement Option 2 (Upstash Redis)

---

## Additional Security Measures

### 1. Per-Account Rate Limiting

Add user-level tracking in addition to IP:

```typescript
// In /api/auth/verify
const ipLimit = checkRateLimit(`verify:ip:${ip}`, RATE_LIMITS.authLogin);
const userLimit = checkRateLimit(`verify:user:${locals.user.id}`, {
  windowMs: 60 * 60 * 1000, // 1 hour
  maxRequests: 10 // Max 10 attempts per hour per user
});

if (!ipLimit.allowed || !userLimit.allowed) {
  return json({ error: 'Too many attempts' }, { status: 429 });
}
```

### 2. Progressive Delays

Add increasing delays after failed attempts:

```typescript
const attempts = await getFailedAttempts(locals.user.id);
const delayMs = Math.min(attempts * 1000, 10000); // Max 10 seconds

if (delayMs > 0) {
  await new Promise(resolve => setTimeout(resolve, delayMs));
}
```

### 3. Lock Account After Multiple Failures

```typescript
const failedAttempts = await incrementFailedAttempts(locals.user.id);

if (failedAttempts >= 10) {
  await lockAccount(locals.user.id);
  await sendSecurityAlert(user.email);
  return json({
    error: 'Account locked due to too many failed verification attempts. Please contact support.'
  }, { status: 423 });
}
```

### 4. Auto-Invalidate Code

```typescript
const failedCodeAttempts = await getCodeAttempts(locals.user.id);

if (failedCodeAttempts >= 3) {
  // Invalidate current code, force user to request new one
  await invalidateVerificationCode(locals.user.id);
  return json({
    error: 'Too many incorrect attempts. Please request a new verification code.'
  }, { status: 400 });
}
```

---

## Monitoring Setup

### Cloudflare Analytics

Set up alert when:
- More than 100 requests to `/api/auth/*` in 5 minutes
- Rate limit triggered more than 10 times in 1 hour

### Application Logging

Add to your verification endpoint:

```typescript
console.warn('[SECURITY] Verification attempt:', {
  userId: locals.user.id,
  email: locals.user.email,
  ip,
  success: result.success,
  timestamp: new Date().toISOString()
});

if (!result.success) {
  // Log to security audit table
  await logSecurityEvent({
    type: 'failed_verification',
    userId: locals.user.id,
    ip,
    metadata: { error: result.error }
  });
}
```

---

## Testing the Fix

After implementing Cloudflare rate limiting:

1. Test with curl:
```bash
# Should succeed 5 times, then block
for i in {1..10}; do
  curl -X POST https://roads.gg/api/auth/verify \
    -H "Content-Type: application/json" \
    -d '{"code":"123456"}' \
    -w "\nStatus: %{http_code}\n"
  sleep 1
done
```

2. Expected results:
   - Requests 1-5: Return 400 (invalid code) or 200 (if code is valid)
   - Requests 6+: Return 429 (rate limited) or 403 (Cloudflare block)

3. Check Cloudflare Security Events to see blocks

---

## Emergency Response

If you're under active attack RIGHT NOW:

1. **Immediate**: Block the IP in Cloudflare manually
   - Security → WAF → Tools → IP Access Rules
   - Add IP with "Block" action

2. **Quick**: Add Cloudflare rate limiting (5 minutes to set up)

3. **Temporary**: Disable verification endpoint
   - Add environment variable `DISABLE_VERIFICATION=true`
   - Return 503 from endpoint

4. **Alert users**: If admin accounts were compromised
   - Email all users about potential breach
   - Force password reset for affected accounts

---

## Cost Comparison

| Solution | Setup Time | Monthly Cost | Scalability | Reliability |
|----------|------------|--------------|-------------|-------------|
| Cloudflare | 5 min | $0 | Excellent | Excellent |
| Upstash Redis | 30 min | $0 (10K/day) | Excellent | Excellent |
| Database | 1 hour | $0 | Good | Good |
| In-Memory (current) | - | $0 | **Poor** | **Poor** |

---

## Summary

1. **Immediate**: Set up Cloudflare Rate Limiting (5 minutes)
2. **Short-term**: Add per-user attempt tracking
3. **Long-term**: Implement comprehensive security logging
4. **Monitor**: Set up alerts for unusual auth activity

This will prevent the 25K request attack from happening again.
