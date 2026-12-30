import crypto from 'crypto';
import { ServerConfig } from './config.ts';

export interface DigitalEmailDispatchInput {
  orderId: string;
  productKind: 'jual_desain' | 'jual_ebook' | 'jual_video';
  productTitle: string;
  recipientEmail: string;
  fileName: string;
  paymentReference?: string;
}

export interface DigitalEmailDispatchResult {
  deliveryId: string;
  orderId: string;
  productKind: 'jual_desain' | 'jual_ebook' | 'jual_video';
  productTitle: string;
  recipientEmail: string;
  fileName: string;
  status: 'terkirim_simulasi' | 'terjadwal_provider';
  mode: 'simulasi' | 'webhook' | 'smtp_ready';
  isSimulation: boolean;
  sentAt: string;
  message: string;
}

export interface EmailIntegrationStatus {
  providerMode: 'simulasi' | 'smtp' | 'webhook';
  configured: boolean;
  simulationActive: boolean;
  fromAddress: string;
  message: string;
}

export function getEmailIntegrationStatus(config: ServerConfig): EmailIntegrationStatus {
  const emailCfg = config.email;
  if (!emailCfg) {
    return {
      providerMode: 'simulasi',
      configured: false,
      simulationActive: true,
      fromAddress: 'KamOjek Digital <no-reply@kamojek.contoh>',
      message: 'Endpoint email siap dalam mode simulasi (belum ada kredensial SMTP/webhook).',
    };
  }

  const configured =
    (emailCfg.providerMode === 'smtp' && emailCfg.smtpConfigured) ||
    (emailCfg.providerMode === 'webhook' && Boolean(emailCfg.webhookUrl));

  return {
    providerMode: emailCfg.providerMode,
    configured,
    simulationActive: !configured || emailCfg.providerMode === 'simulasi',
    fromAddress: emailCfg.fromAddress,
    message: configured
      ? `Integrasi email (${emailCfg.providerMode}) siap digunakan di server.`
      : 'Endpoint email aktif dalam mode simulasi (isi env SMTP/EMAIL_WEBHOOK_URL di server untuk pengiriman nyata).',
  };
}

/**
 * Secret-free digital delivery email adapter.
 * - Defaults strictly to 'simulasi' until SMTP_HOST/SMTP_USER/SMTP_PASS or EMAIL_WEBHOOK_URL
 *   are configured in runtime environment variables on the server.
 */
export async function dispatchDigitalEmailDelivery(
  input: DigitalEmailDispatchInput,
  config: ServerConfig
): Promise<DigitalEmailDispatchResult> {
  const sentAt = new Date().toISOString();
  const deliveryId = `DLV-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  const statusInfo = getEmailIntegrationStatus(config);

  if (
    config.email?.providerMode === 'webhook' &&
    config.email.webhookUrl &&
    /^https?:\/\//i.test(config.email.webhookUrl)
  ) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch(config.email.webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          deliveryId,
          from: statusInfo.fromAddress,
          to: input.recipientEmail,
          subject: `[KamOjek Digital] File ${input.productTitle} (${input.orderId})`,
          orderId: input.orderId,
          productKind: input.productKind,
          productTitle: input.productTitle,
          fileName: input.fileName,
          paymentReference: input.paymentReference || null,
          sentAt,
        }),
        signal: controller.signal,
      });

      if (res.ok) {
        return {
          deliveryId,
          orderId: input.orderId,
          productKind: input.productKind,
          productTitle: input.productTitle,
          recipientEmail: input.recipientEmail,
          fileName: input.fileName,
          status: 'terjadwal_provider',
          mode: 'webhook',
          isSimulation: false,
          sentAt,
          message: 'Permintaan pengiriman email diteruskan ke webhook email terkonfigurasi.',
        };
      }
    } finally {
      clearTimeout(timer);
    }
  }

  // Default honest simulation response (or SMTP plug-in point when mailer transport is attached)
  return {
    deliveryId,
    orderId: input.orderId,
    productKind: input.productKind,
    productTitle: input.productTitle,
    recipientEmail: input.recipientEmail,
    fileName: input.fileName,
    status: 'terkirim_simulasi',
    mode:
      config.email?.providerMode === 'smtp' && config.email.smtpConfigured
        ? 'smtp_ready'
        : 'simulasi',
    isSimulation: true,
    sentAt,
    message:
      'Simulasi: permintaan pengiriman file ke email diterima backend. Hubungkan provider SMTP/API di environment server untuk mengirim email nyata.',
  };
}
