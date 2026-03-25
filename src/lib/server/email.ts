import { Resend } from 'resend';
import { config } from './env';
import { dev } from '$app/environment';

const resend = config.email.resendApiKey ? new Resend(config.email.resendApiKey) : null;

interface SendEmailOptions {
	to: string;
	subject: string;
	html: string;
	text?: string;
}

export async function sendEmail(options: SendEmailOptions): Promise<{ success: boolean; error?: string }> {
	// In development, always log the email for testing
	if (dev) {
		console.log('='.repeat(50));
		console.log('EMAIL' + (resend ? ' (sending via Resend)' : ' (dev mode - not sent)'));
		console.log('='.repeat(50));
		console.log('To:', options.to);
		console.log('Subject:', options.subject);
		console.log('Text:', options.text || '(HTML only)');
		console.log('='.repeat(50));
	}

	if (!resend) {
		if (dev) {
			return { success: true };
		}
		console.error('Resend API key not configured');
		return { success: false, error: 'Email service not configured' };
	}

	try {
		const { error } = await resend.emails.send({
			from: `${config.email.fromName} <${config.email.fromAddress}>`,
			to: options.to,
			subject: options.subject,
			html: options.html,
			text: options.text
		});

		if (error) {
			console.error('Failed to send email:', error);
			// In dev mode, still return success since we logged the code
			return dev ? { success: true } : { success: false, error: error.message };
		}

		return { success: true };
	} catch (e) {
		console.error('Email sending error:', e);
		// In dev mode, still return success since we logged the code
		return dev ? { success: true } : { success: false, error: 'Failed to send email' };
	}
}

export async function sendVerificationEmail(email: string, code: string): Promise<{ success: boolean; error?: string }> {
	// Always log the code in dev for easy testing
	if (dev) {
		console.log('');
		console.log('*'.repeat(50));
		console.log('* VERIFICATION CODE:', code);
		console.log('*'.repeat(50));
		console.log('');
	}

	const subject = 'Verify your roads.je account';

	const html = `
<!DOCTYPE html>
<html>
<head>
	<meta charset="utf-8">
	<meta name="viewport" content="width=device-width, initial-scale=1.0">
	<title>Verify your email</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f4f4f5; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
	<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #f4f4f5;">
		<tr>
			<td align="center" style="padding: 40px 20px;">
				<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 480px; background-color: #ffffff; border-radius: 12px; box-shadow: 0 2px 8px rgba(0,0,0,0.08);">
					<tr>
						<td style="padding: 40px 32px; text-align: center;">
							<h1 style="margin: 0 0 8px; font-size: 24px; font-weight: 700; color: #18181b;">roads.je</h1>
							<p style="margin: 0 0 32px; font-size: 14px; color: #71717a;">Jersey Road Closures</p>

							<h2 style="margin: 0 0 16px; font-size: 20px; font-weight: 600; color: #18181b;">Verify your email</h2>
							<p style="margin: 0 0 24px; font-size: 15px; color: #52525b; line-height: 1.5;">
								Enter this code to verify your email address and complete your registration:
							</p>

							<div style="background-color: #f4f4f5; border-radius: 8px; padding: 20px; margin-bottom: 24px;">
								<span style="font-size: 32px; font-weight: 700; letter-spacing: 8px; color: #2563eb;">${code}</span>
							</div>

							<p style="margin: 0; font-size: 13px; color: #a1a1aa;">
								This code expires in 15 minutes.<br>
								If you didn't create an account, you can ignore this email.
							</p>
						</td>
					</tr>
					<tr>
						<td style="padding: 24px 32px; background-color: #fafafa; border-top: 1px solid #e4e4e7; border-radius: 0 0 12px 12px;">
							<p style="margin: 0; font-size: 12px; color: #a1a1aa; text-align: center;">
								&copy; ${new Date().getFullYear()} roads.je - Jersey Road Closures
							</p>
						</td>
					</tr>
				</table>
			</td>
		</tr>
	</table>
</body>
</html>
`;

	const text = `
Verify your roads.je account

Your verification code is: ${code}

This code expires in 15 minutes.

If you didn't create an account, you can ignore this email.
`;

	return sendEmail({ to: email, subject, html, text });
}

// Generate a 6-digit verification code
export function generateVerificationCode(): string {
	const code = Math.floor(100000 + Math.random() * 900000).toString();
	return code;
}

export async function sendPasswordResetEmail(email: string, resetUrl: string): Promise<{ success: boolean; error?: string }> {
	// Log reset URL in dev for testing
	if (dev) {
		console.log('');
		console.log('*'.repeat(50));
		console.log('* PASSWORD RESET URL:', resetUrl);
		console.log('*'.repeat(50));
		console.log('');
	}

	const subject = 'Reset your roads.je password';

	const html = `
<!DOCTYPE html>
<html>
<head>
	<meta charset="utf-8">
	<meta name="viewport" content="width=device-width, initial-scale=1.0">
	<title>Reset your password</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f4f4f5; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
	<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #f4f4f5;">
		<tr>
			<td align="center" style="padding: 40px 20px;">
				<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 480px; background-color: #ffffff; border-radius: 12px; box-shadow: 0 2px 8px rgba(0,0,0,0.08);">
					<tr>
						<td style="padding: 40px 32px; text-align: center;">
							<h1 style="margin: 0 0 8px; font-size: 24px; font-weight: 700; color: #18181b;">roads.je</h1>
							<p style="margin: 0 0 32px; font-size: 14px; color: #71717a;">Jersey Road Closures</p>

							<h2 style="margin: 0 0 16px; font-size: 20px; font-weight: 600; color: #18181b;">Reset your password</h2>
							<p style="margin: 0 0 24px; font-size: 15px; color: #52525b; line-height: 1.5;">
								Click the button below to reset your password. This link will expire in 1 hour.
							</p>

							<a href="${resetUrl}" style="display: inline-block; padding: 12px 32px; background-color: #2563eb; color: white; text-decoration: none; font-weight: 600; border-radius: 8px; font-size: 15px;">
								Reset Password
							</a>

							<p style="margin: 24px 0 0; font-size: 13px; color: #a1a1aa;">
								If you didn't request a password reset, you can safely ignore this email.
							</p>
						</td>
					</tr>
					<tr>
						<td style="padding: 24px 32px; background-color: #fafafa; border-top: 1px solid #e4e4e7; border-radius: 0 0 12px 12px;">
							<p style="margin: 0; font-size: 12px; color: #a1a1aa; text-align: center;">
								&copy; ${new Date().getFullYear()} roads.je - Jersey Road Closures
							</p>
						</td>
					</tr>
				</table>
			</td>
		</tr>
	</table>
</body>
</html>
`;

	const text = `
Reset your roads.je password

Click the link below to reset your password:
${resetUrl}

This link will expire in 1 hour.

If you didn't request a password reset, you can safely ignore this email.
`;

	return sendEmail({ to: email, subject, html, text });
}

export async function sendContactEmail(data: {
	name: string;
	email: string;
	type: 'bug' | 'feature' | 'general';
	message: string;
}): Promise<{ success: boolean; error?: string }> {
	const subject = `[${data.type.toUpperCase()}] Contact from ${data.name}`;

	const html = `
<!DOCTYPE html>
<html>
<head>
	<meta charset="utf-8">
	<meta name="viewport" content="width=device-width, initial-scale=1.0">
	<title>Contact Form Submission</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f4f4f5; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
	<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #f4f4f5;">
		<tr>
			<td align="center" style="padding: 40px 20px;">
				<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 600px; background-color: #ffffff; border-radius: 12px; box-shadow: 0 2px 8px rgba(0,0,0,0.08);">
					<tr>
						<td style="padding: 40px 32px;">
							<h1 style="margin: 0 0 8px; font-size: 24px; font-weight: 700; color: #18181b;">roads.je</h1>
							<p style="margin: 0 0 32px; font-size: 14px; color: #71717a;">Contact Form Submission</p>

							<div style="background-color: ${
								data.type === 'bug' ? '#fef2f2' :
								data.type === 'feature' ? '#f0f9ff' : '#fafafa'
							}; border-left: 4px solid ${
								data.type === 'bug' ? '#ef4444' :
								data.type === 'feature' ? '#3b82f6' : '#71717a'
							}; padding: 16px; margin-bottom: 24px; border-radius: 4px;">
								<p style="margin: 0; font-size: 14px; font-weight: 600; color: #18181b;">
									${data.type === 'bug' ? '🐛 Bug Report' :
									  data.type === 'feature' ? '✨ Feature Request' : '💬 General Inquiry'}
								</p>
							</div>

							<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom: 24px;">
								<tr>
									<td style="padding: 8px 0; font-size: 13px; font-weight: 600; color: #71717a; width: 80px;">Name:</td>
									<td style="padding: 8px 0; font-size: 14px; color: #18181b;">${data.name}</td>
								</tr>
								<tr>
									<td style="padding: 8px 0; font-size: 13px; font-weight: 600; color: #71717a;">Email:</td>
									<td style="padding: 8px 0; font-size: 14px; color: #18181b;"><a href="mailto:${data.email}" style="color: #2563eb; text-decoration: none;">${data.email}</a></td>
								</tr>
							</table>

							<div style="background-color: #fafafa; border-radius: 8px; padding: 20px; margin-bottom: 24px;">
								<p style="margin: 0 0 8px; font-size: 13px; font-weight: 600; color: #71717a;">Message:</p>
								<p style="margin: 0; font-size: 14px; color: #18181b; line-height: 1.6; white-space: pre-wrap;">${data.message}</p>
							</div>

							<p style="margin: 0; font-size: 13px; color: #a1a1aa;">
								Received: ${new Date().toLocaleString('en-GB', { dateStyle: 'full', timeStyle: 'short' })}
							</p>
						</td>
					</tr>
					<tr>
						<td style="padding: 24px 32px; background-color: #fafafa; border-top: 1px solid #e4e4e7; border-radius: 0 0 12px 12px;">
							<p style="margin: 0; font-size: 12px; color: #a1a1aa; text-align: center;">
								&copy; ${new Date().getFullYear()} roads.je - Jersey Road Closures
							</p>
						</td>
					</tr>
				</table>
			</td>
		</tr>
	</table>
</body>
</html>
`;

	const text = `
Contact Form Submission - roads.je

Type: ${data.type.toUpperCase()}
Name: ${data.name}
Email: ${data.email}

Message:
${data.message}

---
Received: ${new Date().toLocaleString('en-GB', { dateStyle: 'full', timeStyle: 'short' })}
`;

	if (!config.email.contactEmail) {
		console.error('Contact email not configured');
		return { success: false, error: 'Contact email not configured' };
	}

	return sendEmail({ to: config.email.contactEmail, subject, html, text });
}
