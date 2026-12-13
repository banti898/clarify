import logging
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from motor.motor_asyncio import AsyncIOMotorClient

from app.config import Settings

logger = logging.getLogger(__name__)


class ScanRepository:
    """
    Async MongoDB repository (compatible with local mongodb://localhost:27017
    and MongoDB Atlas mongodb+srv://...). Falls back cleanly to in-memory
    storage if MongoDB is temporarily offline so development & tests never crash.
    """

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.client: Optional[AsyncIOMotorClient] = None
        self.collection = None
        self.mongo_connected: bool = False
        self._memory_store: Dict[str, Dict[str, Any]] = {}

    async def connect(self) -> None:
        try:
            self.client = AsyncIOMotorClient(
                self.settings.mongodb_uri,
                serverSelectionTimeoutMS=2500,
            )
            await self.client.admin.command('ping')
            db = self.client[self.settings.mongodb_db]
            self.collection = db['scans']
            await self.collection.create_index('scan_id', unique=True)
            await self.collection.create_index('created_at')
            self.mongo_connected = True
            logger.info('Connected to MongoDB database "%s".', self.settings.mongodb_db)
        except Exception as exc:
            self.mongo_connected = False
            logger.warning(
                'MongoDB not reachable at %s (%s). Using in-memory store until MongoDB is started.',
                self.settings.mongodb_uri,
                exc,
            )

    async def disconnect(self) -> None:
        if self.client is not None:
            self.client.close()
            self.client = None
        self.mongo_connected = False

    async def create_scan(self, doc: Dict[str, Any]) -> None:
        payload = {**doc, 'created_at': datetime.now(timezone.utc)}
        self._memory_store[doc['scan_id']] = payload
        if self.mongo_connected and self.collection is not None:
            await self.collection.replace_one(
                {'scan_id': doc['scan_id']},
                payload,
                upsert=True,
            )

    async def update_scan(self, scan_id: str, fields: Dict[str, Any]) -> None:
        if scan_id in self._memory_store:
            self._memory_store[scan_id].update(fields)
        if self.mongo_connected and self.collection is not None:
            await self.collection.update_one(
                {'scan_id': scan_id},
                {'$set': fields},
            )

    async def get_scan(self, scan_id: str) -> Optional[Dict[str, Any]]:
        if self.mongo_connected and self.collection is not None:
            doc = await self.collection.find_one({'scan_id': scan_id}, {'_id': 0})
            if doc:
                return doc
        return self._memory_store.get(scan_id)

    async def list_recent_scans(self, limit: int = 10) -> List[Dict[str, Any]]:
        if self.mongo_connected and self.collection is not None:
            cursor = (
                self.collection.find(
                    {},
                    {
                        '_id': 0,
                        'scan_id': 1,
                        'url': 1,
                        'status': 1,
                        'pages_scanned': 1,
                        'created_at': 1,
                        'report.scores': 1,
                    },
                )
                .sort('created_at', -1)
                .limit(limit)
            )
            return await cursor.to_list(length=limit)

        items = sorted(
            self._memory_store.values(),
            key=lambda x: x.get('created_at') or datetime.min.replace(tzinfo=timezone.utc),
            reverse=True,
        )
        return [
            {
                'scan_id': item['scan_id'],
                'url': item['url'],
                'status': item['status'],
                'pages_scanned': item.get('pages_scanned', 0),
                'created_at': item.get('created_at'),
                'report': {'scores': item.get('report', {}).get('scores')} if item.get('report') else None,
            }
            for item in items[:limit]
        ]
