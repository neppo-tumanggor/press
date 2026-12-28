/** A tiny SMTP server for tests. Not part of the product. */
export interface TestMailbox {
  from: string;
  to: string;
  data: string;
}

export interface TestSmtp {
  port: number;
  messages: TestMailbox[];
  stop(): void;
}

interface SmtpState {
  buf: string;
  from: string;
  to: string;
  data: boolean;
  body: string;
}

export function startTestSmtp(options?: { rcpt?: number; hang?: boolean }): TestSmtp {
  const messages: TestMailbox[] = [];
  const server = Bun.listen<SmtpState>({
    hostname: "127.0.0.1",
    port: 0,
    socket: {
      open(socket) {
        socket.write("220 test.smtp\r\n");
        socket.data = { buf: "", from: "", to: "", data: false, body: "" };
      },
      data(socket, chunk) {
        if (options?.hang) return;
        const state = socket.data;
        state.buf += chunk.toString("utf8");
        while (true) {
          if (state.data) {
            const end = state.buf.indexOf("\r\n.\r\n");
            if (end < 0) return;
            state.body = state.buf.slice(0, end);
            state.buf = state.buf.slice(end + 5);
            state.data = false;
            messages.push({ from: state.from, to: state.to, data: state.body });
            socket.write("250 queued\r\n");
            continue;
          }
          const at = state.buf.indexOf("\r\n");
          if (at < 0) return;
          const line = state.buf.slice(0, at);
          state.buf = state.buf.slice(at + 2);
          const upper = line.toUpperCase();
          if (upper.startsWith("EHLO") || upper.startsWith("HELO")) {
            socket.write("250-test\r\n250 AUTH LOGIN\r\n");
          } else if (upper === "AUTH LOGIN") {
            socket.write("334 VXNlcm5hbWU6\r\n");
          } else if (upper.startsWith("MAIL FROM:")) {
            state.from = line.slice(10);
            socket.write("250 ok\r\n");
          } else if (upper.startsWith("RCPT TO:")) {
            const code = options?.rcpt ?? 250;
            if (code >= 400) socket.write(`${code} no\r\n`);
            else {
              state.to = line.slice(8);
              socket.write("250 ok\r\n");
            }
          } else if (upper === "DATA") {
            state.data = true;
            socket.write("354 go\r\n");
          } else if (upper === "QUIT") {
            socket.write("221 bye\r\n");
            socket.end();
          } else {
            socket.write("250 ok\r\n");
          }
        }
      },
    },
  });
  return {
    port: server.port,
    messages,
    stop: () => server.stop(true),
  };
}
