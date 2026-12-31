import { ZMKCustomSubsystem } from "@cormoran/zmk-studio-react-hook";

import type { StudioApp } from "./types";

interface Codec<Req, Res> {
  Request: { encode(request: Req): { finish(): Uint8Array } };
  Response: { decode(payload: Uint8Array): Res };
}

export interface CustomRpc<Req, Res> {
  index: number;
  call(request: Req): Promise<Res>;
}

export function customRpc<Req, Res extends { error?: { message: string } | undefined }>(
  app: StudioApp,
  identifier: string,
  codec: Codec<Req, Res>,
): CustomRpc<Req, Res> | null {
  const sub = app.findSubsystem(identifier);
  const connection = app.state.connection;
  if (!sub || !connection) return null;
  const service = new ZMKCustomSubsystem(connection, sub.index);
  return {
    index: sub.index,
    async call(request) {
      const payload = await service.callRPC(codec.Request.encode(request).finish());
      if (!payload) throw new Error("KOROBAR から返事が無い");
      const response = codec.Response.decode(payload);
      if (response.error) throw new Error(response.error.message);
      return response;
    },
  };
}

export function ensure(done: boolean | undefined, failure: string): void {
  if (!done) throw new Error(failure);
}
