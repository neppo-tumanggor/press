import { afterEach, expect, test } from "vitest";
import { SmtpError, sendSmtp } from "./smtp.ts";

interface Mailbox {
  data: string;
}

interface SmtpState {
  buf: string;
  data: boolean;
  auth: "none" | "user" | "pass";
}

function startSmtp(options?: { rcpt?: number; hang?: boolean }) {
  const messages: Mailbox[] = [];
  const server = Bun.listen<SmtpState>({
    hostname: "127.0.0.1",
    port: 0,
    socket: {
      open(socket) {
        socket.write("220 test.smtp\r\n");
        socket.data = { buf: "", data: false, auth: "none" };
      },
      data(socket, chunk) {
        if (options?.hang) return;
        const state = socket.data;
        state.buf += chunk.toString("utf8");
        while (true) {
          if (state.data) {
            const end = state.buf.indexOf("\r\n.\r\n");
            if (end < 0) return;
            messages.push({ data: state.buf.slice(0, end) });
            state.buf = state.buf.slice(end + 5);
            state.data = false;
            socket.write("250 queued\r\n");
            continue;
          }
          const at = state.buf.indexOf("\r\n");
          if (at < 0) return;
          const line = state.buf.slice(0, at);
          state.buf = state.buf.slice(at + 2);
          const upper = line.toUpperCase();
          if (state.auth === "user") {
            state.auth = "pass";
            socket.write("334 UGFzc3dvcmQ6\r\n");
          } else if (state.auth === "pass") {
            state.auth = "none";
            socket.write("235 ok\r\n");
          } else if (upper.startsWith("EHLO") || upper.startsWith("HELO")) {
            socket.write("250-test\r\n250 AUTH LOGIN\r\n");
          } else if (upper === "AUTH LOGIN") {
            state.auth = "user";
            socket.write("334 VXNlcm5hbWU6\r\n");
          } else if (upper.startsWith("RCPT TO:")) {
            const code = options?.rcpt ?? 250;
            socket.write(code >= 400 ? `${code} no\r\n` : "250 ok\r\n");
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
  return { port: server.port, messages, stop: () => server.stop(true) };
}

const target = (port: number, username = "") => ({
  host: "127.0.0.1",
  port,
  encryption: "none" as const,
  username,
  password: username === "" ? "" : "secret-pass",
});

const message = {
  from: "site@example.test",
  to: "a@example.test",
  subject: "Hello",
  text: "Body line\n.hidden",
};

let stop: (() => void) | undefined;
afterEach(() => {
  stop?.();
  stop = undefined;
});

test("sends a message to a mail server on this computer", async () => {
  const smtp = startSmtp();
  stop = smtp.stop;
  await sendSmtp(target(smtp.port), message, new AbortController().signal);
  expect(smtp.messages).toHaveLength(1);
  expect(smtp.messages[0]?.data).toContain("Subject: Hello");
  expect(smtp.messages[0]?.data).toContain("..hidden");
});

test("logs in when a username is set", async () => {
  const smtp = startSmtp();
  stop = smtp.stop;
  await sendSmtp(target(smtp.port, "press"), message, new AbortController().signal);
  expect(smtp.messages).toHaveLength(1);
});

test("treats a 4xx refusal as temporary and a 5xx refusal as permanent", async () => {
  const temporary = startSmtp({ rcpt: 450 });
  stop = temporary.stop;
  const retry = await sendSmtp(target(temporary.port), message, new AbortController().signal).catch(
    (cause: unknown) => cause,
  );
  expect(retry).toBeInstanceOf(SmtpError);
  expect(retry).toMatchObject({ code: "smtp_450", permanent: false });
  temporary.stop();

  const permanent = startSmtp({ rcpt: 550 });
  stop = permanent.stop;
  const failed = await sendSmtp(
    target(permanent.port),
    message,
    new AbortController().signal,
  ).catch((cause: unknown) => cause);
  expect(failed).toMatchObject({ code: "smtp_550", permanent: true });
});

test("stops when the mail server does not answer", async () => {
  const smtp = startSmtp({ hang: true });
  stop = smtp.stop;
  const abort = new AbortController();
  const pending = sendSmtp(target(smtp.port), message, abort.signal);
  abort.abort();
  const failed = await pending.catch((cause: unknown) => cause);
  expect(failed).toMatchObject({ code: "timeout", permanent: false });
});

test("fails to connect when nothing is listening", async () => {
  const failed = await sendSmtp(target(1), message, new AbortController().signal).catch(
    (cause: unknown) => cause,
  );
  expect(failed).toMatchObject({ code: "connect", permanent: false });
});
