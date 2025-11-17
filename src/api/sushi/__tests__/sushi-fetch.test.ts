import {
  createSushiUrlAndHeaders,
  SushiApiEndpoint,
} from '../sushi-fetch';
import chai from 'chai';
import chaiAsPromised from 'chai-as-promised';

chai.use(chaiAsPromised);
const { expect } = chai;
const NULL_SPENDER_ADDRESS = '0x0000000000000000000000000000000000000000';

describe('sushi-fetch', () => {
  it('Should create correct Sushi URLs', async () => {
    expect(
      createSushiUrlAndHeaders(SushiApiEndpoint.GetSwapQuote, 1, true, {
        tokenIn: '0x8798249c2e607446efb7ad49ec89dd1865ff4272',
        tokenOut: '0x6b3595068778dd592e39a122f4f5a5cf09c90fe2',
        amount: '100000000000000'
      }),
    ).to.deep.equal({
      url: `https://api.sushi.com/quote/v7/1?tokenIn=0x8798249c2e607446efb7ad49ec89dd1865ff4272&tokenOut=0x6b3595068778dd592e39a122f4f5a5cf09c90fe2&amount=100000000000000`,
      headers: {}
    });
    expect(
      createSushiUrlAndHeaders(SushiApiEndpoint.GetSwapQuote, 1, true),
    ).to.deep.equal({
      url: 'https://api.sushi.com/quote/v7/1',
      headers: {}
    });

    expect(
      createSushiUrlAndHeaders(SushiApiEndpoint.GetSwapQuote, 1, true, {
        tokenIn: '0x8798249c2e607446efb7ad49ec89dd1865ff4272',
        tokenOut: '0x6b3595068778dd592e39a122f4f5a5cf09c90fe2',
        amount: '100000000000000',
        recipient: NULL_SPENDER_ADDRESS, // this needs to be added in by network, it will be the 'relay adapt contract' ie the contract sending the tx
      }),
    ).to.deep.equal({
      url: `https://api.sushi.com/quote/v7/1?tokenIn=0x8798249c2e607446efb7ad49ec89dd1865ff4272&tokenOut=0x6b3595068778dd592e39a122f4f5a5cf09c90fe2&amount=100000000000000&recipient=${NULL_SPENDER_ADDRESS}`,
      headers: {},
    });
    expect(
      createSushiUrlAndHeaders(SushiApiEndpoint.GetSwapQuote, 1, false),
    ).to.deep.equal({
      url: 'https://api.sushi.com/quote/v7/1',
      headers: {},
    });
  });
});
