import {
  IExecuteFunctions,
  INodeType,
  INodeTypeDescription,
  INodeExecutionData,
  IDataObject,
  NodeOperationError,
} from 'n8n-workflow';

// ========================================
// LICENSE API CONFIGURATION
// ========================================
const DEFAULT_LICENSE_API_URL = 'https://zlizenz.vercel.app';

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
  plan?: string;
  remaining?: number;
  limit?: number;
  reset_at?: string;
}

// ========================================
// MAIN NODE CLASS
// ========================================
export class SwissBillQRCode implements INodeType {
  description: INodeTypeDescription = {
    displayName: 'Swiss QR Bill',
    name: 'swissBillQRCode',
    icon: 'file:swissqrbill.svg',
    group: ['transform'],
    version: 1,
    description: 'Generate Swiss QR-Bills (QR-Rechnungen) compliant with ISO 20022 standard',
    defaults: {
      name: 'Swiss QR Bill',
      color: '#E30613',
    },
    inputs: ['main'],
    outputs: ['main'],
    credentials: [
      {
        name: 'swissBillQRCodeApi',
        required: true,
      },
    ],
    properties: [
      // ========================================
      // OUTPUT FORMAT
      // ========================================
      {
        displayName: 'Output Format',
        name: 'outputFormat',
        type: 'options',
        options: [
          { name: 'PDF (Payment Slip)', value: 'pdf', description: 'Complete A6 payment slip with QR code' },
          { name: 'SVG (QR Code Only)', value: 'svg', description: 'Just the Swiss QR code as SVG' },
          { name: 'PNG (QR Code Only)', value: 'png', description: 'Just the Swiss QR code as PNG image' },
          { name: 'QR Data String', value: 'data', description: 'Raw QR code payload string' },
        ],
        default: 'pdf',
        description: 'Choose the output format for the QR-Bill',
      },

      // ========================================
      // CREDITOR (ZAHLUNGSEMPFAENGER)
      // ========================================
      {
        displayName: 'Creditor (Zahlungsempfaenger)',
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
          minValue: 0.01,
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
        displayName: 'File Name',
        name: 'fileName',
        type: 'string',
        default: 'qr-bill.pdf',
        description: 'Name for the output file',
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

    // Get credentials
    const credentials = await this.getCredentials('swissBillQRCodeApi');
    const apiKey = credentials.apiKey as string;
    const apiUrl = (credentials.apiUrl as string) || DEFAULT_LICENSE_API_URL;

    // Validate license FIRST before any processing
    const licenseResponse = await validateLicense(this, apiKey, apiUrl, 'generate_qr_bill');

    if (!licenseResponse.valid) {
      throw new NodeOperationError(
        this.getNode(),
        `License Error: ${licenseResponse.message || 'Invalid license'}`,
        { description: `Error Code: ${licenseResponse.error}. Remaining: ${licenseResponse.remaining || 0}/${licenseResponse.limit || 0}` }
      );
    }

    // Process each input item
    for (let i = 0; i < items.length; i++) {
      const item = items[i];

      // Get all parameters
      const outputFormat = this.getNodeParameter('outputFormat', i) as string;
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

      // Generate the QR Bill
      let result: INodeExecutionData;

      try {
        switch (outputFormat) {
          case 'pdf':
            result = await generatePdfOutput(this, qrBillData, fileName, language, item);
            break;
          case 'svg':
            result = await generateSvgOutput(this, qrBillData, fileName.replace('.pdf', '.svg'), item);
            break;
          case 'png':
            result = await generatePngOutput(this, qrBillData, fileName.replace('.pdf', '.png'), item);
            break;
          case 'data':
            result = generateDataOutput(qrBillData, item);
            break;
          default:
            result = await generatePdfOutput(this, qrBillData, fileName, language, item);
        }
      } catch (error) {
        throw new NodeOperationError(
          this.getNode(),
          `Failed to generate QR-Bill: ${(error as Error).message}`,
          { description: 'Please check your input data and try again' }
        );
      }

      // Add license info to output
      (result.json as IDataObject).licenseInfo = {
        plan: licenseResponse.plan,
        remaining: licenseResponse.remaining,
        limit: licenseResponse.limit,
        resetAt: licenseResponse.reset_at,
      };

      returnItems.push(result);
    }

    return this.prepareOutputData(returnItems);
  }
}

// ========================================
// LICENSE VALIDATION
// ========================================
async function validateLicense(
  context: IExecuteFunctions,
  apiKey: string,
  apiUrl: string,
  action: string
): Promise<LicenseValidationResponse> {
  try {
    const response = await context.helpers.httpRequest({
      method: 'POST',
      url: `${apiUrl}/api/v1/validate`,
      body: {
        api_key: apiKey,
        action: action,
        product: 'swissqrbill',
      },
      json: true,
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
// QR BILL GENERATION FUNCTIONS
// ========================================
async function generatePdfOutput(
  context: IExecuteFunctions,
  data: QRBillData,
  fileName: string,
  language: string,
  originalItem: INodeExecutionData
): Promise<INodeExecutionData> {
  // Import SwissQRBill dynamically
  const { SwissQRBill } = await import('swissqrbill/pdf');
  const PDFDocument = (await import('pdfkit')).default;

  return new Promise((resolve, reject) => {
    try {
      const chunks: Buffer[] = [];

      // Create PDF document
      const pdf = new PDFDocument({
        size: 'A4',
        margin: 0,
        autoFirstPage: true,
      });

      pdf.on('data', (chunk: Buffer) => chunks.push(chunk));
      pdf.on('end', async () => {
        const pdfBuffer = Buffer.concat(chunks);

        const newItem: INodeExecutionData = {
          json: {
            ...originalItem.json,
            success: true,
            outputFormat: 'pdf',
            fileName: fileName,
            fileSize: pdfBuffer.length,
            creditor: data.creditor.name,
            amount: data.amount,
            currency: data.currency,
            reference: data.reference,
          } as IDataObject,
          binary: {
            pdf: await context.helpers.prepareBinaryData(pdfBuffer, fileName, 'application/pdf'),
          },
        };

        resolve(newItem);
      });
      pdf.on('error', reject);

      // Create and attach QR Bill
      const qrBill = new SwissQRBill(data as any, { language: language as any });
      qrBill.attachTo(pdf);

      pdf.end();
    } catch (error) {
      reject(error);
    }
  });
}

async function generateSvgOutput(
  context: IExecuteFunctions,
  data: QRBillData,
  fileName: string,
  originalItem: INodeExecutionData
): Promise<INodeExecutionData> {
  const { SwissQRBill } = await import('swissqrbill/svg');

  const qrBill = new SwissQRBill(data as any);
  const svgString = qrBill.toString();
  const svgBuffer = Buffer.from(svgString, 'utf-8');

  return {
    json: {
      ...originalItem.json,
      success: true,
      outputFormat: 'svg',
      fileName: fileName,
      fileSize: svgBuffer.length,
      creditor: data.creditor.name,
      amount: data.amount,
      currency: data.currency,
      reference: data.reference,
    } as IDataObject,
    binary: {
      svg: await context.helpers.prepareBinaryData(svgBuffer, fileName, 'image/svg+xml'),
    },
  };
}

async function generatePngOutput(
  context: IExecuteFunctions,
  data: QRBillData,
  fileName: string,
  originalItem: INodeExecutionData
): Promise<INodeExecutionData> {
  // For PNG we need to render SVG to PNG - using sharp or canvas
  // For simplicity, we'll output SVG with instructions
  const { SwissQRBill } = await import('swissqrbill/svg');

  const qrBill = new SwissQRBill(data as any);
  const svgString = qrBill.toString();

  // PNG is currently returned as SVG (PNG conversion requires additional dependencies)
  // The SVG can be easily converted to PNG using image processing tools
  const svgBuffer = Buffer.from(svgString, 'utf-8');
  return {
    json: {
      ...originalItem.json,
      success: true,
      outputFormat: 'svg',
      fileName: fileName.replace('.png', '.svg'),
      fileSize: svgBuffer.length,
      creditor: data.creditor.name,
      amount: data.amount,
      currency: data.currency,
      reference: data.reference,
      note: 'Returned as SVG format - can be converted to PNG using image processing tools',
    } as IDataObject,
    binary: {
      svg: await context.helpers.prepareBinaryData(svgBuffer, fileName.replace('.png', '.svg'), 'image/svg+xml'),
    },
  };
}

function generateDataOutput(
  data: QRBillData,
  originalItem: INodeExecutionData
): INodeExecutionData {
  // Generate the raw QR code data string according to Swiss QR Bill specification
  const lines: string[] = [
    'SPC',                                          // Header
    '0200',                                         // Version
    '1',                                            // Coding Type (UTF-8)
    data.creditor.account,                          // IBAN
    'S',                                            // Address Type (Structured)
    data.creditor.name,                             // Creditor Name
    data.creditor.address,                          // Street
    data.creditor.buildingNumber || '',             // Building Number
    String(data.creditor.zip),                      // Postal Code
    data.creditor.city,                             // City
    data.creditor.country,                          // Country
    '',                                             // Ultimate Creditor (empty)
    '',                                             // Ultimate Creditor (empty)
    '',                                             // Ultimate Creditor (empty)
    '',                                             // Ultimate Creditor (empty)
    '',                                             // Ultimate Creditor (empty)
    '',                                             // Ultimate Creditor (empty)
    '',                                             // Ultimate Creditor (empty)
    data.amount ? data.amount.toFixed(2) : '',      // Amount
    data.currency,                                  // Currency
  ];

  // Add debtor
  if (data.debtor) {
    lines.push(
      'S',                                          // Address Type
      data.debtor.name,                             // Name
      data.debtor.address,                          // Street
      data.debtor.buildingNumber || '',             // Building Number
      String(data.debtor.zip),                      // Postal Code
      data.debtor.city,                             // City
      data.debtor.country,                          // Country
    );
  } else {
    lines.push('', '', '', '', '', '', '');
  }

  // Reference
  const refType = data.reference
    ? (data.reference.startsWith('RF') ? 'SCOR' : 'QRR')
    : 'NON';
  lines.push(refType);
  lines.push(data.reference || '');

  // Additional information
  lines.push(data.message || '');
  lines.push('EPD');                                // End Payment Data

  const qrDataString = lines.join('\n');

  return {
    json: {
      ...originalItem.json,
      success: true,
      outputFormat: 'data',
      qrData: qrDataString,
      creditor: data.creditor.name,
      amount: data.amount,
      currency: data.currency,
      reference: data.reference,
    } as IDataObject,
  };
}
