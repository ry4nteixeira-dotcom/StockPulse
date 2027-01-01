from tests.auth_helpers import PASSWORD
from tests.inventory.helpers import move
from tests.reports.helpers import days_ago
from tests.world import World, add_product

AUDIT = "/api/v1/audit-logs"


def test_admin_sees_who_did_what_newest_first(world: World) -> None:
    product = add_product(world.admin)
    move(world.operator, "in", product, quantity=3, reason="Compra")

    body = world.admin.get(AUDIT).json()

    newest = body["items"][0]
    assert (newest["action"], newest["actor_name"]) == ("stock.in", "Bruno Lima")
    assert newest["after"]["quantity_delta"] == 3
    assert newest["request_id"]
    actions = [item["action"] for item in body["items"]]
    assert "company.registered" in actions and "product.created" in actions
    assert PASSWORD not in str(body)


def test_filters_by_action_person_and_period(world: World) -> None:
    add_product(world.admin)
    users = world.admin.get("/api/v1/users").json()["items"]
    (operator,) = [user for user in users if user["role"] == "operator"]

    def actions(query: str) -> set[str]:
        response = world.admin.get(AUDIT + query)
        assert response.status_code == 200, response.text
        return {item["action"] for item in response.json()["items"]}

    assert actions("?action=product.created") == {"product.created"}
    assert actions(f"?actor_user_id={operator['id']}") == {"auth.login_succeeded"}
    assert actions(f"?date_to={days_ago(1)}") == set()
    assert "product.created" in actions(f"?date_from={days_ago(0)}")


def test_other_company_is_never_listed(world: World) -> None:
    add_product(world.rival, sku="RIVAL")
    rival_admin = world.rival.get("/api/v1/auth/me").json()["user"]["id"]

    assert "RIVAL" not in str(world.admin.get(f"{AUDIT}?page_size=100").json())
    assert world.admin.get(f"{AUDIT}?actor_user_id={rival_admin}").json()["total"] == 0


def test_audit_cannot_be_written_through_the_api(world: World) -> None:
    for method in ("post", "patch", "delete"):
        assert world.admin.request(method, AUDIT).status_code == 405
