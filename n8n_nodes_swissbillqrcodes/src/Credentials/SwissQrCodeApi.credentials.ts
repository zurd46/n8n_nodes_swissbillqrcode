import {
  ICredentialType,
  INodeProperties,
} from 'n8n-workflow';

export class SwissQrCodeApi implements ICredentialType {
  name = 'swissQrCodeApi';
  displayName = 'Swiss QR Code API';
  documentationUrl = 'https://github.com/zurd46/n8n_nodes_swissbillqrcode';

  properties: INodeProperties[] = [
    {
      displayName: 'API Key',
      name: 'apiKey',
      type: 'string',
      typeOptions: { ***REMOVED***: true },
      default: '',
      required: true,
      description: 'Your Swiss QR Code API key',
    },
  ];
}
