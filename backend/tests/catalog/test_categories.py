import time
from concurrent.futures import ThreadPoolExecutor

import pytest
from sqlalchemy import Engine, text

from tests.auth_helpers import rows
from tests.world import World, add_category, add_product


def actions(db: Engine) -> list[str]:
    return [
        row["action"]
        for row in rows(
            db, "SELECT action FROM audit_logs WHERE entity_type = 'category' ORDER BY created_at"
        )
    ]


def test_admin_creates_renames_and_deletes(world: World, db: Engine) -> None:
    category = add_category(world.admin, "  Ferragens  ")

    listed = world.operator.get("/api/v1/categories").json()
    assert [item["name"] for item in listed["items"]] == ["Ferragens"]

    renamed = world.admin.patch(f"/api/v1/categories/{category}", json={"name": "Fixadores"})
    assert renamed.json()["name"] == "Fixadores"
    assert world.admin.delete(f"/api/v1/categories/{category}").status_code == 204
    assert world.admin.get("/api/v1/categories").json()["total"] == 0
    assert actions(db) == ["category.created", "category.updated", "category.deleted"]


def test_name_is_unique_per_company_ignoring_case(world: World) -> None:
    add_category(world.admin, "Ferragens")

    response = world.admin.post("/api/v1/categories", json={"name": "FERRAGENS"})

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "category_taken"
    assert world.rival.post("/api/v1/categories", json={"name": "Ferragens"}).status_code == 201


def test_category_with_products_cannot_be_deleted(world: World) -> None:
    category = add_category(world.admin)
    add_product(world.admin, category_id=category)

    response = world.admin.delete(f"/api/v1/categories/{category}")

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "category_in_use"
    assert world.admin.get("/api/v1/categories").json()["total"] == 1


@pytest.mark.parametrize(("method", "body"), [("PATCH", {"name": "Fixadores"}), ("DELETE", None)])
def test_category_deleted_by_someone_else_meanwhile_is_not_found(
    world: World, db: Engine, method: str, body: dict[str, str] | None
) -> None:
    category = add_category(world.admin)

    with ThreadPoolExecutor(1) as pool:
        with db.begin() as other_admin:
            other_admin.execute(text(f"DELETE FROM categories WHERE id = '{category}'"))
            pending = pool.submit(
                world.admin.request, method, f"/api/v1/categories/{category}", json=body
            )
            time.sleep(0.5)  # a requisição fica esperando a exclusão terminar
        response = pending.result()

    assert response.status_code == 404
    assert actions(db) == ["category.created"]
