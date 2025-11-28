// Type definitions for n8n-core
import { INodeExecutionData, IDataObject, ICredentialDataDecryptedObject } from 'n8n-workflow';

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
