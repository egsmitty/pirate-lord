import { createSocket } from 'node:dgram';
import { networkInterfaces } from 'node:os';

const VIRTUAL =
  /vethernet|wsl|virtual|vmware|docker|tailscale|zerotier|vpn|loopback|hyper-v|tun|tap/i;

/** This computer's addresses on the home network, the likeliest first. */
export async function lanAddresses(): Promise<string[]> {
  const found = Object.entries(networkInterfaces()).flatMap(([name, list]) =>
    (list ?? [])
      .filter((it) => it.family === 'IPv4' && !it.internal && !it.address.startsWith('169.254.'))
      .map((it) => ({ address: it.address, virtual: VIRTUAL.test(name) })),
  );
  const main = await outgoingAddress();
  const score = (it: { address: string; virtual: boolean }) =>
    (it.virtual ? 0 : 2) + (it.address === main ? 1 : 0);
  return found.sort((a, b) => score(b) - score(a)).map((it) => it.address);
}

/** Asks the system which address it would use to go out. Nothing is actually sent. */
function outgoingAddress(): Promise<string | null> {
  return new Promise((resolve) => {
    const socket = createSocket('udp4');
    const done = (address: string | null) => {
      socket.close();
      resolve(address);
    };
    socket.once('error', () => done(null));
    socket.connect(53, '192.0.2.1', () => done(socket.address().address));
  });
}
