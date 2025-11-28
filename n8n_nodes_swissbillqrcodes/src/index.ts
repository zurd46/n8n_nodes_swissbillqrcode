import { SwissBillQRCode } from './SwissBillQRCode.node';
import { SwissBillQRCodeApi } from './Credentials/SwissBillQRCodeApi.credentials';

module.exports = {
  nodes: [SwissBillQRCode],
  credentials: [SwissBillQRCodeApi],
};
