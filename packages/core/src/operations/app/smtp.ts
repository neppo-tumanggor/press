import type { Socket } from "bun";
import type { MailEncryption } from "../domain/mail.ts";

export interface SmtpTarget {
  host: string;
  port: number;
  encryption: MailEncryption;
  username: string;
  password: string;
}

export interface SmtpMessage {
  from: string;
  to: string;
  subject: string;
  text: string;
}

export class SmtpError extends Error {
  readonly code: string;
  readonly permanent: boolean;
  constructor(code: string, permanent: boolean) {
    super(code);
    this.code = code;
    this.permanent = permanent;
  }
}

class Reader {
  private buffer = "";
  private waiters: Array<(line: string) => void> = [];
  private failed: SmtpError | undefined;

  push(chunk: string): void {
    this.buffer += chunk;
    this.flush();
  }

  fail(error: SmtpError): void {
    this.failed = error;
    for (const waiter of this.waiters) waiter("");
    this.waiters = [];
  }

  private flush(): void {
    while (this.waiters.length > 0) {
      const at = this.buffer.indexOf("\n");
      if (at < 0) return;
      const line = this.buffer.slice(0, at).replace(/\r$/, "");
      this.buffer = this.buffer.slice(at + 1);
      if (/^\d{3}-/.test(line)) continue;
      this.waiters.shift()?.(line);
    }
  }

  read(signal: AbortSignal): Promise<string> {
    if (this.failed) return Promise.reject(this.failed);
    return new Promise((resolve, reject) => {
      const onAbort = () => reject(new SmtpError("timeout", false));
      if (signal.aborted) {
        onAbort();
        return;
      }
      signal.addEventListener("abort", onAbort, { once: true });
      this.waiters.push((line) => {
        signal.removeEventListener("abort", onAbort);
        if (this.failed) reject(this.failed);
        else resolve(line);
      });
      this.flush();
    });
  }
}

function classify(reply: string): SmtpError | undefined {
  const code = Number(reply.slice(0, 3));
  if (code >= 200 && code < 400) return undefined;
  if (code >= 500) return new SmtpError(`smtp_${code}`, true);
  return new SmtpError(`smtp_${code || "reply"}`, false);
}

async function command(
  socket: Socket<Reader>,
  reader: Reader,
  signal: AbortSignal,
  line?: string,
): Promise<string> {
  if (line !== undefined) socket.write(`${line}\r\n`);
  const reply = await reader.read(signal);
  const failed = classify(reply);
  if (failed) throw failed;
  return reply;
}

/** Sends one message. Local hosts are allowed: the site owner chose the mail server. */
export async function sendSmtp(
  target: SmtpTarget,
  message: SmtpMessage,
  signal: AbortSignal,
): Promise<void> {
  const reader = new Reader();
  let socket: Socket<Reader>;
  try {
    socket = await Bun.connect({
      hostname: target.host,
      port: target.port,
      tls: target.encryption === "tls",
      data: reader,
      socket: {
        data(sock, chunk) {
          sock.data.push(chunk.toString("utf8"));
        },
        error(sock) {
          sock.data.fail(new SmtpError("connect", false));
        },
        connectError(_sock, _error) {
          reader.fail(new SmtpError("connect", false));
        },
      },
    });
  } catch {
    throw new SmtpError("connect", false);
  }
  if (signal.aborted) {
    socket.end();
    throw new SmtpError("timeout", false);
  }
  try {
    await command(socket, reader, signal);
    await command(socket, reader, signal, "EHLO press");
    if (target.encryption === "starttls") {
      await command(socket, reader, signal, "STARTTLS");
      const upgraded = socket.upgradeTLS({
        data: reader,
        tls: { servername: target.host },
        socket: {
          data(sock, chunk) {
            sock.data.push(chunk.toString("utf8"));
          },
          error(sock) {
            sock.data.fail(new SmtpError("connect", false));
          },
        },
      });
      if (!upgraded) throw new SmtpError("starttls", false);
      socket = upgraded[0];
      await command(socket, reader, signal, "EHLO press");
    }
    if (target.username !== "") {
      await command(socket, reader, signal, "AUTH LOGIN");
      await command(socket, reader, signal, Buffer.from(target.username).toString("base64"));
      await command(socket, reader, signal, Buffer.from(target.password).toString("base64"));
    }
    await command(socket, reader, signal, `MAIL FROM:<${message.from}>`);
    await command(socket, reader, signal, `RCPT TO:<${message.to}>`);
    await command(socket, reader, signal, "DATA");
    const body = [
      `From: ${message.from}`,
      `To: ${message.to}`,
      `Subject: ${message.subject}`,
      "MIME-Version: 1.0",
      "Content-Type: text/plain; charset=utf-8",
      "",
      message.text.replace(/^\./gm, ".."),
      ".",
    ].join("\r\n");
    await command(socket, reader, signal, body);
    socket.write("QUIT\r\n");
  } catch (cause) {
    if (cause instanceof SmtpError) throw cause;
    throw new SmtpError("connect", false);
  } finally {
    socket.end();
  }
}
