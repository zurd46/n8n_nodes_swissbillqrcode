import {
  ICredentialType,
  INodeProperties,
} from 'n8n-workflow';

export class SwissBillQRCodeApi implements ICredentialType {
  name = 'swissBillQRCodeApi';
  displayName = 'Swiss Bill QR Code API';
  documentationUrl = 'https://docs.swissqrbill.ch/api-key';

  properties: INodeProperties[] = [
    {
      displayName: 'API Key',
      name: 'apiKey',
      type: 'string',
      typeOptions: { ***REMOVED***: true },
      default: '',
      required: true,
      description: 'Your Swiss QR Bill API key (starts with sqb_). Get one at https://swissqrbill.ch',
    },
    {
      displayName: 'API URL',
      name: 'apiUrl',
      type: 'string',
      default: 'https://zlizenz.vercel.app',
      description: 'The License API URL. Use default unless you have a self-hosted instance.',
    },
  ];
}
