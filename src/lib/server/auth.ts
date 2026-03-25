import bcrypt from 'bcrypt';
import crypto from 'crypto';
import { db, users, sessions, type User, type NewUser } from './db';
import { eq, and, gt, lt } from 'drizzle-orm';
import { config } from './env';
import { dev } from '$app/environment';

const BCRYPT_ROUNDS = 12;
const SESSION_COOKIE_NAME = 'session';
const SESSION_TOKEN_BYTES = 32; // 256 bits of entropy

// Generate cryptographically secure session token
function generateSessionToken(): string {
	return crypto.randomBytes(SESSION_TOKEN_BYTES).toString('base64url');
}

export async function hashPassword(password: string): Promise<string> {
	return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
	return bcrypt.compare(password, hash);
}

export async function createUser(email: string, password: string, role: 'user' | 'admin' = 'user'): Promise<User> {
	const passwordHash = await hashPassword(password);
	const [user] = await db.insert(users).values({
		email: email.toLowerCase(),
		passwordHash,
		role
	}).returning();
	return user;
}

export async function getUserByEmail(email: string): Promise<User | null> {
	const [user] = await db.select().from(users).where(eq(users.email, email.toLowerCase()));
	return user || null;
}

export async function setVerificationCode(userId: string, code: string): Promise<void> {
	const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes
	await db.update(users).set({
		verificationCode: code,
		verificationCodeExpiresAt: expiresAt
	}).where(eq(users.id, userId));
}

export async function verifyEmailCode(userId: string, code: string): Promise<{ success: boolean; error?: string }> {
	const [user] = await db.select().from(users).where(eq(users.id, userId));

	if (!user) {
		return { success: false, error: 'User not found' };
	}

	if (user.emailVerified) {
		return { success: false, error: 'Email already verified' };
	}

	if (!user.verificationCode || !user.verificationCodeExpiresAt) {
		return { success: false, error: 'No verification code found. Please request a new one.' };
	}

	if (new Date() > user.verificationCodeExpiresAt) {
		return { success: false, error: 'Verification code has expired. Please request a new one.' };
	}

	// Timing-safe comparison to prevent timing attacks
	const codeMatch = crypto.timingSafeEqual(
		Buffer.from(user.verificationCode),
		Buffer.from(code.padEnd(6, '0').slice(0, 6))
	);

	if (!codeMatch) {
		return { success: false, error: 'Invalid verification code' };
	}

	// Mark email as verified and clear code
	await db.update(users).set({
		emailVerified: new Date(),
		verificationCode: null,
		verificationCodeExpiresAt: null
	}).where(eq(users.id, userId));

	return { success: true };
}

export async function markEmailVerified(userId: string): Promise<void> {
	await db.update(users).set({
		emailVerified: new Date(),
		verificationCode: null,
		verificationCodeExpiresAt: null
	}).where(eq(users.id, userId));
}

// Password Reset Functions
export function generateResetToken(): string {
	return crypto.randomBytes(32).toString('hex');
}

export async function setResetToken(userId: string, token: string): Promise<void> {
	const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
	await db.update(users).set({
		resetToken: token,
		resetTokenExpiresAt: expiresAt
	}).where(eq(users.id, userId));
}

export async function verifyResetToken(token: string): Promise<{ success: boolean; userId?: string; error?: string }> {
	const [user] = await db.select({
		id: users.id,
		resetToken: users.resetToken,
		resetTokenExpiresAt: users.resetTokenExpiresAt
	}).from(users).where(eq(users.resetToken, token));

	if (!user) {
		return { success: false, error: 'Invalid or expired reset link' };
	}

	if (!user.resetTokenExpiresAt || new Date() > user.resetTokenExpiresAt) {
		return { success: false, error: 'Reset link has expired. Please request a new one.' };
	}

	return { success: true, userId: user.id };
}

export async function resetPassword(userId: string, newPassword: string): Promise<void> {
	const passwordHash = await hashPassword(newPassword);
	await db.update(users).set({
		passwordHash,
		resetToken: null,
		resetTokenExpiresAt: null
	}).where(eq(users.id, userId));
}

export async function createSession(userId: string): Promise<string> {
	const expiresAt = new Date(Date.now() + config.session.maxAge);
	const [session] = await db.insert(sessions).values({
		userId,
		expiresAt
	}).returning();
	return session.id;
}

export async function getSession(sessionId: string): Promise<{ session: typeof sessions.$inferSelect; user: User } | null> {
	const result = await db
		.select()
		.from(sessions)
		.innerJoin(users, eq(sessions.userId, users.id))
		.where(
			and(
				eq(sessions.id, sessionId),
				gt(sessions.expiresAt, new Date())
			)
		);

	if (result.length === 0) return null;

	return {
		session: result[0].sessions,
		user: result[0].users
	};
}

export async function deleteSession(sessionId: string): Promise<void> {
	await db.delete(sessions).where(eq(sessions.id, sessionId));
}

export async function deleteExpiredSessions(): Promise<void> {
	await db.delete(sessions).where(lt(sessions.expiresAt, new Date()));
}

export async function updateLastLogin(userId: string): Promise<void> {
	await db.update(users).set({ lastLogin: new Date() }).where(eq(users.id, userId));
}

export function getSessionCookieName(): string {
	return SESSION_COOKIE_NAME;
}

export function createSessionCookie(sessionId: string): string {
	const maxAge = config.session.maxAge / 1000; // Convert to seconds
	const secure = dev ? '' : ' Secure;'; // Only set Secure flag in production (HTTPS)
	return `${SESSION_COOKIE_NAME}=${sessionId}; Path=/; HttpOnly; SameSite=Strict;${secure} Max-Age=${maxAge}`;
}

export function createLogoutCookie(): string {
	const secure = dev ? '' : ' Secure;';
	return `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Strict;${secure} Max-Age=0`;
}

export async function ensureAdminExists(): Promise<void> {
	if (!config.admin.email || !config.admin.password) {
		console.log('Admin credentials not configured, skipping admin setup');
		return;
	}

	const existingAdmin = await getUserByEmail(config.admin.email);
	if (!existingAdmin) {
		console.log('Creating initial admin user...');
		await createUser(config.admin.email, config.admin.password, 'admin');
		console.log('Admin user created');
	}
}
