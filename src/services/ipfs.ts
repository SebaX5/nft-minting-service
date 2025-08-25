import { PinataSDK } from '@pinata/sdk';

export class IPFSService {
  private pinata: PinataSDK;

  constructor() {
    const apiKey = process.env.PINATA_API_KEY;
    const secretKey = process.env.PINATA_SECRET_KEY;
    
    if (!apiKey || !secretKey) {
      throw new Error('Pinata API credentials are required');
    }

    this.pinata = new PinataSDK({
      pinataApiKey: apiKey,
      pinataSecretApiKey: secretKey
    });
  }

  async uploadJSON(metadata: object): Promise<string> {
    try {
      const result = await this.pinata.pinJSONToIPFS(metadata);
      return `https://gateway.pinata.cloud/ipfs/${result.IpfsHash}`;
    } catch (error) {
      console.error('Error uploading to IPFS:', error);
      throw error;
    }
  }

  async uploadFile(file: Buffer, filename: string): Promise<string> {
    try {
      const result = await this.pinata.pinFileToIPFS(file, {
        pinataMetadata: { name: filename }
      });
      return `https://gateway.pinata.cloud/ipfs/${result.IpfsHash}`;
    } catch (error) {
      console.error('Error uploading file to IPFS:', error);
      throw error;
    }
  }
}