"""Thin wrapper around NATS for publishing/subscribing to typed messages.

Keeps JSON (de)serialisation and connection handling in one place so every
service talks to the bus the same way. Subjects used across the platform:

  detections.<sensor_type>   raw sensor detections (from adapters/simulator)
  tracks.updated             fused tracks (from fusion service)
  alerts.raised              threat alerts (from threat service)
"""

from __future__ import annotations

import json
from typing import AsyncIterator, Optional

import nats
from nats.aio.client import Client as NatsClient
from pydantic import BaseModel


class Bus:
    def __init__(self, servers: str) -> None:
        self._servers = servers
        self._nc: Optional[NatsClient] = None

    async def connect(self) -> None:
        if self._nc is None or self._nc.is_closed:
            self._nc = await nats.connect(
                servers=self._servers,
                name="airwatch",
                max_reconnect_attempts=-1,
            )

    async def close(self) -> None:
        if self._nc is not None and not self._nc.is_closed:
            await self._nc.drain()

    @property
    def client(self) -> NatsClient:
        if self._nc is None:
            raise RuntimeError("Bus.connect() must be called first")
        return self._nc

    async def publish_model(self, subject: str, model: BaseModel) -> None:
        payload = model.model_dump_json().encode("utf-8")
        await self.client.publish(subject, payload)

    async def publish_json(self, subject: str, data: dict) -> None:
        await self.client.publish(subject, json.dumps(data).encode("utf-8"))

    async def subscribe_json(self, subject: str) -> AsyncIterator[dict]:
        sub = await self.client.subscribe(subject)
        async for msg in sub.messages:
            yield json.loads(msg.data.decode("utf-8"))
