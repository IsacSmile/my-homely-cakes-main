import { NextResponse } from 'next/server';
import { db } from '@/db';
import { settings } from '@/db/schema';
import { inArray } from 'drizzle-orm';
import { getAdminFromCookies } from '@/lib/auth';
import { sendAdminOrderEmail } from '@/lib/notifications';

export const dynamic = 'force-dynamic';

export async function POST() {
  const admin = await getAdminFromCookies();
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const emailSettings = await db
      .select()
      .from(settings)
      .where(inArray(settings.key, ['admin_email', 'resend_api_key', 'resend_from_email']))
      .all();

    const settingsMap = (emailSettings || []).reduce((acc: Record<string, string>, curr: any) => {
      if (curr?.key) acc[curr.key] = curr.value || '';
      return acc;
    }, {});

    const adminEmail = settingsMap.admin_email || process.env.ADMIN_NOTIFICATION_EMAIL || 'myhomelycakes@gmail.com';
    const resendApiKey = settingsMap.resend_api_key || undefined;
    const resendFromEmail = settingsMap.resend_from_email || undefined;

    const result = await sendAdminOrderEmail({
      orderNumber: '#MHC-TEST',
      customerName: 'Admin Email Diagnostic Test',
      mobile: '+91 99470 66011',
      notes: 'Diagnostic test triggered from Admin Settings.',
      itemsSummary: '- Test Cake (500g) x 1 = ₹500',
      totalAmount: 500,
      adminEmail,
      resendApiKey,
      resendFromEmail,
    });

    return NextResponse.json({
      ...result,
      recipient: adminEmail,
      hasEnvResendKey: Boolean(process.env.RESEND_API_KEY?.trim()),
      hasDbResendKey: Boolean(resendApiKey?.trim()),
    });
  } catch (error: any) {
    console.error('Test email error:', error);
    return NextResponse.json({ success: false, error: error?.message || 'Test email failed' }, { status: 500 });
  }
}

