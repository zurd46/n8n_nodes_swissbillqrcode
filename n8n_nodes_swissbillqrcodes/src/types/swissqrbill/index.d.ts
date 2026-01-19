// Type declarations for swissqrbill

declare module 'swissqrbill/pdf' {
  import PDFKit from 'pdfkit';

  export interface QRBillData {
    currency: 'CHF' | 'EUR';
    amount?: number;
    reference?: string;
    creditor: {
      account: string;
      name: string;
      address: string;
      buildingNumber?: string | number;
      zip: string | number;
      city: string;
      country: string;
    };
    debtor?: {
      name: string;
      address: string;
      buildingNumber?: string | number;
      zip: string | number;
      city: string;
      country: string;
    };
    message?: string;
    additionalInformation?: string;
    av1?: string;
    av2?: string;
  }

  export interface QRBillOptions {
    fontName?: 'Arial' | 'Frutiger' | 'Helvetica' | 'Liberation Sans';
    language?: 'DE' | 'EN' | 'FR' | 'IT';
    outlines?: boolean;
    scissors?: boolean;
    separate?: boolean;
  }

  export class SwissQRBill {
    constructor(data: QRBillData, options?: QRBillOptions);
    attachTo(doc: PDFKit.PDFDocument): void;
  }
}

declare module 'swissqrbill/svg' {
  export interface QRBillData {
    currency: 'CHF' | 'EUR';
    amount?: number;
    reference?: string;
    creditor: {
      account: string;
      name: string;
      address: string;
      buildingNumber?: string | number;
      zip: string | number;
      city: string;
      country: string;
    };
    debtor?: {
      name: string;
      address: string;
      buildingNumber?: string | number;
      zip: string | number;
      city: string;
      country: string;
    };
    message?: string;
    additionalInformation?: string;
    av1?: string;
    av2?: string;
  }

  export interface QRBillOptions {
    fontName?: 'Arial' | 'Frutiger' | 'Helvetica' | 'Liberation Sans';
    language?: 'DE' | 'EN' | 'FR' | 'IT';
    outlines?: boolean;
    scissors?: boolean;
  }

  export class SwissQRBill {
    constructor(data: QRBillData, options?: QRBillOptions);
    toString(): string;
    readonly element: SVGElement;
  }
}
