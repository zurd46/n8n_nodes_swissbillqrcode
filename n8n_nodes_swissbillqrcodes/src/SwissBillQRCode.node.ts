import {
  IExecuteFunctions,
  INodeType,
  INodeTypeDescription,
  INodeExecutionData,
  IDataObject,
  NodeOperationError,
} from 'n8n-workflow';

// ========================================
// LICENSE API URL
// ========================================
const LICENSE_API_URL = 'https://license-server-jiexma9yi-zurd46s-projects.vercel.app/api/validate';

// ========================================
// INTERFACES
// ========================================
interface QRBillCreditor {
  account: string;
  name: string;
  address: string;
  buildingNumber?: string;
  zip: string | number;
  city: string;
  country: string;
}

interface QRBillDebtor {
  name: string;
  address: string;
  buildingNumber?: string;
  zip: string | number;
  city: string;
  country: string;
}

interface QRBillData {
  currency: 'CHF' | 'EUR';
  amount?: number;
  reference?: string;
  creditor: QRBillCreditor;
  debtor?: QRBillDebtor;
  message?: string;
  additionalInformation?: string;
}

interface LicenseValidationResponse {
  valid: boolean;
  error?: string;
  message?: string;
  customer?: string;
  plan?: string;
  expiresAt?: string;
}

// ========================================
// MAIN NODE CLASS
// ========================================
export class SwissBillQRCode implements INodeType {
  description: INodeTypeDescription = {
    displayName: 'Swiss QR Code',
    name: 'swissQrCode',
    icon: 'file:swissqrbill.svg',
    group: ['transform'],
    version: 1,
    description: 'Generate Swiss QR-Bills (QR-Rechnungen) compliant with ISO 20022 standard',
    defaults: {
      name: 'Swiss QR Code',
      color: '#E30613',
    },
    inputs: ['main'],
    outputs: ['main'],
    credentials: [
      {
        name: 'swissQrCodeApi',
        required: true,
      },
    ],
    properties: [
      // ========================================
      // CREDITOR (ZAHLUNGSEMPFAENGER) - REQUIRED
      // ========================================
      {
        displayName: 'Creditor (Zahlungsempfänger)',
        name: 'creditorSection',
        type: 'notice',
        default: '',
      },
      {
        displayName: 'IBAN',
        name: 'creditorIban',
        type: 'string',
        default: '',
        required: true,
        placeholder: 'CH93 0076 2011 6238 5295 7',
        description: 'IBAN or QR-IBAN of the payment recipient. QR-IBAN (starting with 30xxx-31xxx) requires QR reference.',
      },
      {
        displayName: 'Name',
        name: 'creditorName',
        type: 'string',
        default: '',
        required: true,
        placeholder: 'Muster AG',
        description: 'Name of the creditor (max 70 characters)',
      },
      {
        displayName: 'Street',
        name: 'creditorStreet',
        type: 'string',
        default: '',
        required: true,
        placeholder: 'Musterstrasse',
        description: 'Street name without house number',
      },
      {
        displayName: 'House Number',
        name: 'creditorBuildingNumber',
        type: 'string',
        default: '',
        placeholder: '1',
        description: 'House/building number (optional)',
      },
      {
        displayName: 'Postal Code',
        name: 'creditorZip',
        type: 'string',
        default: '',
        required: true,
        placeholder: '8000',
        description: 'Postal/ZIP code',
      },
      {
        displayName: 'City',
        name: 'creditorCity',
        type: 'string',
        default: '',
        required: true,
        placeholder: 'Zuerich',
        description: 'City name',
      },
      {
        displayName: 'Country',
        name: 'creditorCountry',
        type: 'string',
        default: 'CH',
        placeholder: 'CH',
        description: 'Two-letter country code (ISO 3166-1)',
      },

      // ========================================
      // PAYMENT DETAILS
      // ========================================
      {
        displayName: 'Payment Details',
        name: 'paymentSection',
        type: 'notice',
        default: '',
      },
      {
        displayName: 'Amount',
        name: 'amount',
        type: 'number',
        typeOptions: {
          minValue: 0,
          maxValue: 999999999.99,
        },
        default: 0,
        placeholder: '1500.50',
        description: 'Payment amount. Leave at 0 for an open amount (customer fills in).',
      },
      {
        displayName: 'Currency',
        name: 'currency',
        type: 'options',
        options: [
          { name: 'CHF (Swiss Francs)', value: 'CHF' },
          { name: 'EUR (Euro)', value: 'EUR' },
        ],
        default: 'CHF',
        description: 'Payment currency',
      },
      {
        displayName: 'Reference Type',
        name: 'referenceType',
        type: 'options',
        options: [
          { name: 'QR Reference (QRR)', value: 'QRR', description: 'Swiss QR reference - use with QR-IBAN' },
          { name: 'Creditor Reference (SCOR)', value: 'SCOR', description: 'ISO 11649 Creditor Reference - use with standard IBAN' },
          { name: 'No Reference (NON)', value: 'NON', description: 'Without reference - use with standard IBAN' },
        ],
        default: 'NON',
        description: 'Type of payment reference',
      },
      {
        displayName: 'Reference Number',
        name: 'reference',
        type: 'string',
        default: '',
        placeholder: '21 00000 00003 13947 14300 09017',
        description: 'Reference number (QRR: 27 digits, SCOR: RF + max 23 chars)',
        displayOptions: {
          show: {
            referenceType: ['QRR', 'SCOR'],
          },
        },
      },
      {
        displayName: 'Message',
        name: 'message',
        type: 'string',
        default: '',
        placeholder: 'Rechnung Nr. 2025-001',
        description: 'Unstructured message to debtor (max 140 characters)',
      },

      // ========================================
      // DEBTOR (ZAHLUNGSPFLICHTIGER) - OPTIONAL
      // ========================================
      {
        displayName: 'Include Debtor',
        name: 'includeDebtor',
        type: 'boolean',
        default: false,
        description: 'Whether to include debtor (payer) information on the QR-Bill',
      },
      {
        displayName: 'Debtor Name',
        name: 'debtorName',
        type: 'string',
        default: '',
        placeholder: 'Max Muster',
        description: 'Name of the debtor/payer',
        displayOptions: {
          show: {
            includeDebtor: [true],
          },
        },
      },
      {
        displayName: 'Debtor Street',
        name: 'debtorStreet',
        type: 'string',
        default: '',
        placeholder: 'Kundenweg',
        displayOptions: {
          show: {
            includeDebtor: [true],
          },
        },
      },
      {
        displayName: 'Debtor House Number',
        name: 'debtorBuildingNumber',
        type: 'string',
        default: '',
        placeholder: '42',
        displayOptions: {
          show: {
            includeDebtor: [true],
          },
        },
      },
      {
        displayName: 'Debtor Postal Code',
        name: 'debtorZip',
        type: 'string',
        default: '',
        placeholder: '3000',
        displayOptions: {
          show: {
            includeDebtor: [true],
          },
        },
      },
      {
        displayName: 'Debtor City',
        name: 'debtorCity',
        type: 'string',
        default: '',
        placeholder: 'Bern',
        displayOptions: {
          show: {
            includeDebtor: [true],
          },
        },
      },
      {
        displayName: 'Debtor Country',
        name: 'debtorCountry',
        type: 'string',
        default: 'CH',
        placeholder: 'CH',
        displayOptions: {
          show: {
            includeDebtor: [true],
          },
        },
      },

      // ========================================
      // OUTPUT OPTIONS
      // ========================================
      {
        displayName: 'Output Options',
        name: 'outputOptionsSection',
        type: 'notice',
        default: '',
      },
      {
        displayName: 'File Name (without extension)',
        name: 'fileName',
        type: 'string',
        default: 'qr-bill',
        description: 'Base name for the output files (PDF and SVG will be generated)',
      },
      {
        displayName: 'Language',
        name: 'language',
        type: 'options',
        options: [
          { name: 'German', value: 'DE' },
          { name: 'French', value: 'FR' },
          { name: 'Italian', value: 'IT' },
          { name: 'English', value: 'EN' },
        ],
        default: 'DE',
        description: 'Language for the payment slip labels',
      },
    ],
  };

  async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
    const items = this.getInputData();
    const returnItems: INodeExecutionData[] = [];

    // Get credentials - REQUIRED
    const credentials = await this.getCredentials('swissQrCodeApi');
    const apiKey = credentials.apiKey as string;

    if (!apiKey) {
      throw new NodeOperationError(
        this.getNode(),
        'API Key is required',
        { description: 'Please configure your Swiss QR Code API credentials' }
      );
    }

    // Validate license FIRST before any processing
    const licenseResponse = await validateLicense(this, apiKey);

    if (!licenseResponse.valid) {
      throw new NodeOperationError(
        this.getNode(),
        `License Error: ${licenseResponse.message || licenseResponse.error || 'Invalid API key'}`,
        { description: 'Please check your API key or contact support' }
      );
    }

    // Process each input item
    for (let i = 0; i < items.length; i++) {
      const item = items[i];

      // Get all parameters
      const creditorIban = this.getNodeParameter('creditorIban', i) as string;
      const creditorName = this.getNodeParameter('creditorName', i) as string;
      const creditorStreet = this.getNodeParameter('creditorStreet', i) as string;
      const creditorBuildingNumber = this.getNodeParameter('creditorBuildingNumber', i) as string;
      const creditorZip = this.getNodeParameter('creditorZip', i) as string;
      const creditorCity = this.getNodeParameter('creditorCity', i) as string;
      const creditorCountry = this.getNodeParameter('creditorCountry', i) as string;

      const amount = this.getNodeParameter('amount', i) as number;
      const currency = this.getNodeParameter('currency', i) as 'CHF' | 'EUR';
      const referenceType = this.getNodeParameter('referenceType', i) as string;
      const message = this.getNodeParameter('message', i) as string;

      const includeDebtor = this.getNodeParameter('includeDebtor', i) as boolean;
      const fileName = this.getNodeParameter('fileName', i) as string;
      const language = this.getNodeParameter('language', i) as string;

      // Build QR Bill data
      const qrBillData: QRBillData = {
        currency,
        creditor: {
          account: cleanIban(creditorIban),
          name: creditorName,
          address: creditorStreet,
          buildingNumber: creditorBuildingNumber || undefined,
          zip: creditorZip,
          city: creditorCity,
          country: creditorCountry || 'CH',
        },
      };

      // Add amount if specified
      if (amount > 0) {
        qrBillData.amount = amount;
      }

      // Add reference
      if (referenceType !== 'NON') {
        const reference = this.getNodeParameter('reference', i) as string;
        if (reference) {
          qrBillData.reference = reference.replace(/\s/g, '');
        }
      }

      // Add message
      if (message) {
        qrBillData.message = message;
      }

      // Add debtor if included
      if (includeDebtor) {
        const debtorName = this.getNodeParameter('debtorName', i) as string;
        const debtorStreet = this.getNodeParameter('debtorStreet', i) as string;
        const debtorBuildingNumber = this.getNodeParameter('debtorBuildingNumber', i) as string;
        const debtorZip = this.getNodeParameter('debtorZip', i) as string;
        const debtorCity = this.getNodeParameter('debtorCity', i) as string;
        const debtorCountry = this.getNodeParameter('debtorCountry', i) as string;

        if (debtorName && debtorStreet && debtorZip && debtorCity) {
          qrBillData.debtor = {
            name: debtorName,
            address: debtorStreet,
            buildingNumber: debtorBuildingNumber || undefined,
            zip: debtorZip,
            city: debtorCity,
            country: debtorCountry || 'CH',
          };
        }
      }

      // Validate IBAN
      if (!validateIban(qrBillData.creditor.account)) {
        throw new NodeOperationError(
          this.getNode(),
          `Invalid IBAN: ${creditorIban}`,
          { description: 'Please provide a valid Swiss or Liechtenstein IBAN (CH/LI)' }
        );
      }

      // Check QR-IBAN and reference compatibility
      const isQrIban = checkIsQrIban(qrBillData.creditor.account);
      if (isQrIban && referenceType !== 'QRR') {
        throw new NodeOperationError(
          this.getNode(),
          'QR-IBAN requires QRR reference type',
          { description: 'When using a QR-IBAN (IID 30000-31999), you must use QRR reference type' }
        );
      }
      if (!isQrIban && referenceType === 'QRR') {
        throw new NodeOperationError(
          this.getNode(),
          'QRR reference requires QR-IBAN',
          { description: 'To use QRR reference type, you need a QR-IBAN (IID 30000-31999)' }
        );
      }

      // Generate BOTH PDF and SVG outputs
      try {
        const result = await generateDualOutput(this, qrBillData, fileName, language, item);
        returnItems.push(result);
      } catch (error) {
        throw new NodeOperationError(
          this.getNode(),
          `Failed to generate QR-Bill: ${(error as Error).message}`,
          { description: 'Please check your input data and try again' }
        );
      }
    }

    return this.prepareOutputData(returnItems);
  }
}

// ========================================
// LICENSE VALIDATION
// ========================================
async function validateLicense(
  context: IExecuteFunctions,
  apiKey: string
): Promise<LicenseValidationResponse> {
  try {
    const response = await context.helpers.httpRequest({
      method: 'POST',
      url: LICENSE_API_URL,
      body: {
        api_key: apiKey,
      },
      json: true,
      timeout: 10000,
    });

    return response as LicenseValidationResponse;
  } catch (error: any) {
    // Handle HTTP errors
    if (error.response?.body) {
      return error.response.body as LicenseValidationResponse;
    }
    return {
      valid: false,
      error: 'CONNECTION_ERROR',
      message: `Could not connect to license server: ${error.message}`,
    };
  }
}

// ========================================
// IBAN UTILITIES
// ========================================
function cleanIban(iban: string): string {
  return iban.replace(/\s/g, '').toUpperCase();
}

function validateIban(iban: string): boolean {
  const cleaned = cleanIban(iban);

  // Check length (CH/LI = 21 characters)
  if (cleaned.length !== 21) return false;

  // Check country code
  if (!cleaned.startsWith('CH') && !cleaned.startsWith('LI')) return false;

  // Modulo 97 check
  const rearranged = cleaned.slice(4) + cleaned.slice(0, 4);
  const numeric = rearranged.replace(/[A-Z]/g, c => (c.charCodeAt(0) - 55).toString());

  try {
    return BigInt(numeric) % 97n === 1n;
  } catch {
    return false;
  }
}

function checkIsQrIban(iban: string): boolean {
  const cleaned = cleanIban(iban);
  const iid = parseInt(cleaned.substring(4, 9));
  return iid >= 30000 && iid <= 31999;
}

// ========================================
// DUAL OUTPUT GENERATION (PDF + SVG)
// ========================================
async function generateDualOutput(
  context: IExecuteFunctions,
  data: QRBillData,
  fileName: string,
  language: string,
  originalItem: INodeExecutionData
): Promise<INodeExecutionData> {
  // Import libraries dynamically
  const { SwissQRBill: SwissQRBillPdf } = await import('swissqrbill/pdf');
  const { SwissQRBill: SwissQRBillSvg } = await import('swissqrbill/svg');
  const PDFDocument = (await import('pdfkit')).default;

  // Generate SVG (QR code image)
  const qrBillSvg = new SwissQRBillSvg(data as any);
  const svgString = qrBillSvg.toString();
  const svgBuffer = Buffer.from(svgString, 'utf-8');

  // Generate PDF (complete payment slip)
  const pdfBuffer = await new Promise<Buffer>((resolve, reject) => {
    try {
      const chunks: Buffer[] = [];

      const pdf = new PDFDocument({
        size: 'A4',
        margin: 0,
        autoFirstPage: true,
      });

      pdf.on('data', (chunk: Buffer) => chunks.push(chunk));
      pdf.on('end', () => resolve(Buffer.concat(chunks)));
      pdf.on('error', reject);

      const qrBill = new SwissQRBillPdf(data as any, { language: language as any });
      qrBill.attachTo(pdf);

      pdf.end();
    } catch (error) {
      reject(error);
    }
  });

  // Return item with both binary outputs
  return {
    json: {
      ...originalItem.json,
      success: true,
      creditor: data.creditor.name,
      creditorIban: data.creditor.account,
      amount: data.amount || 0,
      currency: data.currency,
      reference: data.reference || null,
      message: data.message || null,
      debtor: data.debtor?.name || null,
      pdfFileName: `${fileName}.pdf`,
      svgFileName: `${fileName}.svg`,
      pdfFileSize: pdfBuffer.length,
      svgFileSize: svgBuffer.length,
    } as IDataObject,
    binary: {
      pdf: await context.helpers.prepareBinaryData(pdfBuffer, `${fileName}.pdf`, 'application/pdf'),
      qrcode: await context.helpers.prepareBinaryData(svgBuffer, `${fileName}.svg`, 'image/svg+xml'),
    },
  };
}
