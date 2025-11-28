// Type definitions for n8n-workflow

export interface IExecuteFunctions {
  getInputData(): INodeExecutionData[];
  getNodeParameter(parameterName: string, itemIndex: number, fallbackValue?: any): any;
  getCredentials(type: string): Promise<ICredentialDataDecryptedObject>;
  getNode(): any;
  helpers: {
    httpRequest(options: IHttpRequestOptions): Promise<any>;
    prepareBinaryData(buffer: Buffer, fileName: string, mimeType: string): Promise<any>;
    returnJsonArray(data: any): INodeExecutionData[];
  };
  prepareOutputData(outputData: INodeExecutionData[]): INodeExecutionData[][];
}

export interface IHttpRequestOptions {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  url: string;
  headers?: { [key: string]: string };
  body?: any;
  json?: boolean;
  encoding?: string | null;
  returnFullResponse?: boolean;
}

export interface INodeType {
  description: INodeTypeDescription;
  methods?: any;
  execute?(this: IExecuteFunctions): Promise<INodeExecutionData[][]>;
}

export interface INodeTypeDescription {
  displayName?: string;
  name?: string;
  icon?: string;
  group?: string[];
  version?: number;
  description?: string;
  defaults?: {
    name?: string;
    color?: string;
  };
  inputs?: string[];
  outputs?: string[];
  credentials?: Array<{
    name: string;
    required?: boolean;
  }>;
  properties?: INodeProperties[];
}

export interface INodeProperties {
  displayName: string;
  name: string;
  type: string;
  default?: any;
  description?: string;
  placeholder?: string;
  options?: Array<{
    name: string;
    value: string;
    description?: string;
  }>;
  required?: boolean;
  typeOptions?: {
    rows?: number;
    ***REMOVED***?: boolean;
    minValue?: number;
    maxValue?: number;
    [key: string]: any;
  };
  displayOptions?: {
    show?: {
      [key: string]: any[];
    };
    hide?: {
      [key: string]: any[];
    };
  };
}

export interface IDataObject {
  [key: string]: any;
}

export interface INodeExecutionData {
  json: IDataObject;
  binary?: IBinaryKeyData;
}

export interface IBinaryKeyData {
  [key: string]: IBinaryData;
}

export interface IBinaryData {
  data: string;
  mimeType: string;
  fileName?: string;
  fileSize?: number;
  fileExtension?: string;
}

export class NodeOperationError extends Error {
  constructor(node: any, message: string, options?: { description?: string });
}

export class NodeApiError extends Error {
  constructor(node: any, error: any, options?: { message?: string; description?: string });
}

export interface ICredentialType {
  name: string;
  displayName: string;
  documentationUrl?: string;
  properties: INodeProperties[];
  test?: {
    request: {
      baseURL: string;
      url: string;
      method?: string;
      body?: any;
    };
  };
}

export interface ICredentialDataDecryptedObject {
  [key: string]: any;
}
