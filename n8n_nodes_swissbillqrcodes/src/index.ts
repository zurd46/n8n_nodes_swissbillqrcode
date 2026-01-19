import { SwissBillQRCode } from './SwissBillQRCode.node';
import { SwissQrCodeApi } from './Credentials/SwissQrCodeApi.credentials';

module.exports = {
  nodes: [SwissBillQRCode],
  credentials: [SwissQrCodeApi],
};
