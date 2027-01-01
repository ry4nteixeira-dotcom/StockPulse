import pytest
from sqlalchemy import Engine, text
from sqlalchemy.exc import IntegrityError

from tests.auth_helpers import execute, rows
from tests.world import World, add_category, add_product

PRODUCTS = "/api/v1/products"


def names(world: World, query: str = "") -> list[str]:
    response = world.operator.get(f"{PRODUCTS}{query}")
    assert response.status_code == 200, response.text
    return [item["sku"] for item in response.json()["items"]]


def product_logs(db: Engine) -> list[dict[str, object]]:
    return rows(db, "SELECT * FROM audit_logs WHERE entity_type = 'product' ORDER BY created_at")


def test_product_starts_with_no_stock_and_normalized_sku(world: World, db: Engine) -> None:
    category = add_category(world.admin)

    product = add_product(
        world.admin, sku="  par-m8 ", category_id=category, cost_price="0.5", min_stock=20
    )

    body = world.operator.get(f"{PRODUCTS}/{product}").json()
    assert body == {
        "id": product,
        "sku": "PAR-M8",
        "name": "Parafuso sextavado M8",
        "description": "",
        "category_id": category,
        "category_name": "Ferragens",
        "cost_price": "0.50",
        "min_stock": 20,
        "current_stock": 0,
        "is_active": True,
    }
    (log,) = product_logs(db)
    assert log["action"] == "product.created"
    assert log["after"]["cost_price"] == "0.50"  # type: ignore[index]


@pytest.mark.parametrize(
    "extra",
    [
        {"current_stock": 50},
        {"company_id": "0" * 32},
        {"is_active": False},
        {"min_stock": -1},
        {"min_stock": 10_000_000_000},
        {"cost_price": "-1"},
        {"cost_price": "1.234"},
        {"sku": "   "},
        {"name": "x\x00y"},
        {"description": "d" * 501},
    ],
)
def test_create_rejects_invalid_input(world: World, db: Engine, extra: dict[str, object]) -> None:
    payload = {"sku": "A1", "name": "Arruela"} | extra

    assert world.admin.post(PRODUCTS, json=payload).status_code == 422
    assert rows(db, "SELECT id FROM products") == []


def test_sku_is_unique_per_company_even_if_inactive(world: World) -> None:
    product = add_product(world.admin, sku="PAR-M8")
    world.admin.post(f"{PRODUCTS}/{product}/deactivate")

    response = world.admin.post(PRODUCTS, json={"sku": "par-m8", "name": "Outro"})

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "sku_taken"
    add_product(world.rival, sku="PAR-M8")


def test_update_changes_only_what_was_sent_and_audits_it(world: World, db: Engine) -> None:
    category = add_category(world.admin)
    product = add_product(world.admin, category_id=category, cost_price="2.00")

    response = world.admin.patch(
        f"{PRODUCTS}/{product}", json={"min_stock": 5, "category_id": None, "cost_price": "2"}
    )

    assert response.status_code == 200
    assert response.json()["category_id"] is None
    assert response.json()["name"] == "Parafuso sextavado M8"
    log = product_logs(db)[-1]
    assert log["action"] == "product.updated"
    assert log["before"] == {"category_id": category, "min_stock": 0}
    assert log["after"] == {"category_id": None, "min_stock": 5}


def test_update_without_changes_is_not_audited(world: World, db: Engine) -> None:
    product = add_product(world.admin)

    world.admin.patch(f"{PRODUCTS}/{product}", json={"sku": "par-m8"})

    assert [log["action"] for log in product_logs(db)] == ["product.created"]


@pytest.mark.parametrize("patch", [{"current_stock": 9}, {"name": None}, {"is_active": False}])
def test_update_cannot_touch_stock_or_status(world: World, patch: dict[str, object]) -> None:
    product = add_product(world.admin)

    assert world.admin.patch(f"{PRODUCTS}/{product}", json=patch).status_code == 422


def test_deactivate_and_activate(world: World, db: Engine) -> None:
    product = add_product(world.admin)

    assert world.admin.post(f"{PRODUCTS}/{product}/deactivate").json()["is_active"] is False
    world.admin.post(f"{PRODUCTS}/{product}/deactivate")
    assert world.admin.post(f"{PRODUCTS}/{product}/activate").json()["is_active"] is True

    assert [log["action"] for log in product_logs(db)] == [
        "product.created",
        "product.deactivated",
        "product.activated",
    ]


def test_product_with_stock_cannot_be_deactivated(world: World, db: Engine) -> None:
    product = add_product(world.admin)
    execute(db, "UPDATE products SET current_stock = 3")

    response = world.admin.post(f"{PRODUCTS}/{product}/deactivate")

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "product_has_stock"


def test_list_searches_filters_and_paginates(world: World) -> None:
    category = add_category(world.admin)
    add_product(world.admin, sku="PAR-M8", name="Parafuso", category_id=category)
    add_product(world.admin, sku="LUV-G", name="Luva nitrílica")
    old = add_product(world.admin, sku="FIT-20", name="Fita isolante")
    world.admin.post(f"{PRODUCTS}/{old}/deactivate")
    add_product(world.rival, sku="RIVAL-1", name="Parafuso rival")

    assert names(world) == ["LUV-G", "PAR-M8"]
    assert names(world, "?search=paraf") == ["PAR-M8"]
    assert names(world, "?search=luv-") == ["LUV-G"]
    assert names(world, f"?category_id={category}") == ["PAR-M8"]
    assert names(world, "?status=inactive") == ["FIT-20"]
    assert names(world, "?status=all") == ["FIT-20", "LUV-G", "PAR-M8"]
    assert names(world, "?page=2&page_size=1") == ["PAR-M8"]
    assert world.operator.get(f"{PRODUCTS}?status=all&page_size=1").json()["total"] == 3


@pytest.mark.parametrize("search", ["%25", "_", "%27%20OR%201%3D1%20--"])
def test_search_text_is_never_treated_as_a_pattern(world: World, search: str) -> None:
    add_product(world.admin)

    assert names(world, f"?search={search}") == []


@pytest.mark.parametrize("query", ["?search=%00", "?page_size=101", "?status=deleted", "?page=0"])
def test_list_rejects_invalid_parameters(world: World, query: str) -> None:
    assert world.operator.get(f"{PRODUCTS}{query}").status_code == 422


def test_category_of_another_company_cannot_be_used(world: World, db: Engine) -> None:
    rival_category = add_category(world.rival)
    product = add_product(world.admin)

    created = world.admin.post(
        PRODUCTS, json={"sku": "X1", "name": "Xis", "category_id": rival_category}
    )
    updated = world.admin.patch(f"{PRODUCTS}/{product}", json={"category_id": rival_category})

    assert (created.status_code, updated.status_code) == (404, 404)
    assert created.json()["error"]["code"] == "category_not_found"
    assert names(world, f"?category_id={rival_category}") == []
    assert rows(db, "SELECT id FROM products WHERE category_id IS NOT NULL") == []


def test_database_refuses_a_category_from_another_company(world: World, db: Engine) -> None:
    rival_category = add_category(world.rival)
    add_product(world.admin)

    with pytest.raises(IntegrityError), db.begin() as conn:
        conn.execute(text(f"UPDATE products SET category_id = '{rival_category}'"))
