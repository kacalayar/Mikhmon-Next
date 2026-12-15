import { NextResponse } from "next/server";
import net from "net";

export function testTcpConnection(
  host: string,
  port: number,
  headers: Record<string, string>,
  timeout = 5000,
): Promise<NextResponse> {
  return new Promise<NextResponse>((resolve) => {
    const socket = new net.Socket();

    const timer = setTimeout(() => {
      socket.destroy();
      resolve(
        NextResponse.json(
          { success: false, error: "Connection timeout", host, port },
          { headers },
        ),
      );
    }, timeout);

    socket.connect(port, host, () => {
      clearTimeout(timer);
      socket.destroy();
      resolve(
        NextResponse.json(
          { success: true, message: "Ping OK", host, port },
          { headers },
        ),
      );
    });

    socket.on("error", (err) => {
      clearTimeout(timer);
      socket.destroy();
      resolve(
        NextResponse.json(
          { success: false, error: err.message, host, port },
          { headers },
        ),
      );
    });
  });
}
