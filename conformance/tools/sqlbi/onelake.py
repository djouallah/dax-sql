"""The lakehouse's Iceberg REST catalog in OneLake, for pyiceberg (ONELAKE_WAREHOUSE, ONELAKE_TOKEN)."""
import os

ENDPOINT = "https://onelake.table.fabric.microsoft.com/iceberg"
SCHEMA = "daxconf"


def catalog():
    from pyiceberg.catalog import load_catalog

    token = os.environ["ONELAKE_TOKEN"]
    return load_catalog("onelake", **{
        "uri": ENDPOINT,
        "warehouse": os.environ["ONELAKE_WAREHOUSE"],
        "token": token,
        "adls.account-name": "onelake",
        "adls.account-host": "onelake.blob.fabric.microsoft.com",
        "adls.token": token,
    })
