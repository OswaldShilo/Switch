"""Say what kind of unusual payment it is, and give forecasts a range

Revision ID: 002_unusual_kind_forecast_range
Revises: 001_create_output_tables
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = '002_unusual_kind_forecast_range'
down_revision: Union[str, None] = '001_create_output_tables'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('anomaly_flags', sa.Column('kind', sa.Text(), nullable=True))
    for name in ('spend_low', 'spend_high', 'predicted_bills'):
        op.add_column('forecasts', sa.Column(name, sa.Numeric(14, 2), nullable=True))


def downgrade() -> None:
    for name in ('predicted_bills', 'spend_high', 'spend_low'):
        op.drop_column('forecasts', name)
    op.drop_column('anomaly_flags', 'kind')
