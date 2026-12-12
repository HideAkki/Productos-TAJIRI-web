import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import {
  catalogProducts,
  packageContents,
  priceOf,
  quoteBox,
} from "../src/components/store/store-data.ts";

test("solo se cotizan paquetes de la casa o recetas propias autorizadas", () => {
  const custom = {
    id: "mi-receta",
    name: "Mi merienda",
    contents: packageContents([{ id: "chakula-cacao", quantity: 2, price: 1 }]),
  };
  assert.equal(
    quoteBox([{ id: custom.id, quantity: 1, price: 1 }], "fortnightly", [
      custom,
    ]).amount,
    2400000,
  );
  assert.equal(
    quoteBox([{ id: "duo-chakula", quantity: 2 }], "monthly").amount,
    4800000,
  );
  assert.throws(() =>
    quoteBox([{ id: "duo-chakula", quantity: 1 }], "bimonthly"),
  );
  for (const lines of [
    [],
    [{ id: "chakula-cacao", quantity: 1 }],
    [{ id: custom.id, quantity: 1 }],
    [{ id: "duo-chakula", quantity: -1 }],
  ])
    assert.throws(() => quoteBox(lines, "weekly"));
  assert.throws(() => packageContents([]));
  assert.throws(() =>
    packageContents([{ id: "producto-inventado", quantity: 1 }]),
  );
});

test("las presentaciones tienen precios por unidad y se conservan al cotizar en centavos", () => {
  assert.equal(catalogProducts.length, 9);
  const prices = {
    "imara-asili-16oz": 10000,
    "imara-asili-9oz": 7000,
    "yogurt-griego-16oz": 12000,
    "yogurt-griego-9oz": 9000,
    "su-kukayo": 5000,
    "masa-arepas": 5000,
    "sara-dulce": 2000,
    "chakula-cacao": 12000,
    "chakula-cafe": 12000,
    "yogurt-griego-bebible": 12000,
    leactiva: 10000,
  };
  for (const [id, cop] of Object.entries(prices))
    assert.equal(priceOf([{ id, quantity: 1 }]), cop);
  const contents = [
    { id: "yogurt-griego", quantity: 1 },
    { id: "yogurt-griego-9oz", quantity: 2 },
  ];
  assert.deepEqual(packageContents(contents), [
    { id: "yogurt-griego-16oz", quantity: 1 },
    contents[1],
  ]);
  const quote = quoteBox([{ id: "personal", quantity: 2 }], "weekly", [
    { id: "personal", name: "Mi paquete", contents },
  ]);
  assert.equal(quote.amount, 6000000);
  assert.deepEqual(quote.items[0].contents, packageContents(contents));
  assert.throws(() =>
    packageContents([...contents, { id: "yogurt-griego-16oz", quantity: 1 }]),
  );
});

test("ciclos de prueba en PostgreSQL: exclusión, cobro automático, PSE manual y cancelación", async () => {
  const db = new PGlite();
  try {
    await db.exec(
      "create role anon; create role authenticated; create role service_role; create schema auth; create table auth.users(id uuid primary key);",
    );
    await db.exec(
      await readFile(
        new URL("../supabase/store-sandbox.sql", import.meta.url),
        "utf8",
      ),
    );
    async function scalar(sql, params = []) {
      return Object.values((await db.query(sql, params)).rows[0])[0];
    }
    const user = await scalar(
      "insert into auth.users values(gen_random_uuid()) returning id",
    );
    const box = (method) =>
      scalar(
        "insert into public.tajiri_test_boxes(id,customer,email,delivery,items,months,amount,method,acceptance,personal_auth) values(gen_random_uuid(),$1,'test@example.org','{}','[]',1,2800000,$2,'terms','personal') returning id",
        [user, method],
      );
    const claim = (id, manual) =>
      scalar("select public.tajiri_test_claim($1,$2)", [id, manual]);
    const settle = (ref, status, method, amount = 2800000) =>
      db.query("select public.tajiri_test_settle($1,$2,$3,$4,$5)", [
        ref,
        "tx-" + ref,
        status,
        amount,
        method,
      ]);
    // Keep now() stable so the exact next deadline is compared inside one transaction.
    await db.exec("begin");
    for (const [frequency, months, interval] of [
      ["weekly", null, "7 days"],
      ["fortnightly", null, "15 days"],
      ["monthly", null, "1 month"],
      [null, 1, "1 month"],
      [null, 2, "2 months"],
    ]) {
      const id = await scalar(
        `insert into tajiri_test_boxes(id,customer,email,delivery,items,months,frequency,amount,method,acceptance,personal_auth)
         values(gen_random_uuid(),$1,'test@example.org','{}','[]',$2,$3,2800000,'card','terms','auth') returning id`,
        [user, months, frequency],
      );
      await settle(await claim(id, true), "APPROVED", "card");
      assert.equal(
        await scalar(
          "select due_at = now() + $2::interval from tajiri_test_boxes where id=$1",
          [id, interval],
        ),
        true,
      );
    }
    await db.exec("commit");
    for (const method of ["card", "pse"]) {
      const id = await box(method);
      if (method === "pse") assert.equal(await claim(id, false), null);
      const ref = await claim(id, true);
      assert.ok(ref);
      assert.equal(await claim(id, true), null);
      await assert.rejects(settle(ref, "APPROVED", method, 1));
      await settle(ref, "PENDING", method);
      assert.equal(await claim(id, true), null);
      await settle(ref, "APPROVED", method);
      const due = await scalar(
        "select due_at::text from public.tajiri_test_boxes where id=$1",
        [id],
      );
      await settle(ref, "APPROVED", method);
      assert.equal(
        await scalar(
          "select due_at::text from public.tajiri_test_boxes where id=$1",
          [id],
        ),
        due,
      );
      assert.equal(await claim(id, true), null);
      await db.query(
        "update public.tajiri_test_boxes set due_at=now()-interval '1 day' where id=$1",
        [id],
      );
      const auto = await claim(id, false);
      if (method === "card") assert.ok(auto);
      else assert.equal(auto, null);
      const renewal = auto || (await claim(id, true));
      await settle(renewal, "DECLINED", method);
      assert.equal(await claim(id, false), null);
      const retry = await claim(id, true);
      assert.ok(retry);
      await db.query(
        "update public.tajiri_test_boxes set state='cancelled' where id=$1",
        [id],
      );
      await settle(retry, "APPROVED", method);
      assert.equal(
        await scalar("select state from public.tajiri_test_boxes where id=$1", [
          id,
        ]),
        "cancelled",
      );
      assert.equal(await claim(id, true), null);
    }
    assert.equal(
      await scalar(
        "select has_table_privilege('authenticated','public.tajiri_test_boxes','select')",
      ),
      false,
    );
    assert.equal(
      await scalar(
        "select has_function_privilege('anon','public.tajiri_test_claim(uuid,boolean)','execute')",
      ),
      false,
    );
  } finally {
    await db.close();
  }
});

test("pedidos por cobro aprobado, permisos administrativos e historial de entregas", async () => {
  const db = new PGlite();
  try {
    const schema = (name) =>
      readFile(new URL("../supabase/" + name, import.meta.url), "utf8");
    await db.exec(`create role anon; create role authenticated; create role service_role;
      create schema auth; create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      grant usage on schema auth to authenticated;`);
    await db.exec(await schema("analytics-setup.sql"));
    await db.exec(await schema("store-sandbox.sql"));
    const scalar = async (sql, args = []) =>
      Object.values((await db.query(sql, args)).rows[0])[0];
    const customer = await scalar(
      "insert into auth.users values (gen_random_uuid()) returning id",
    );
    const admin = await scalar(
      "insert into auth.users values (gen_random_uuid()) returning id",
    );
    await db.query("insert into tajiri_admins values ($1)", [admin]);
    const box = await scalar(
      `insert into tajiri_test_boxes(id,customer,email,delivery,items,months,amount,method,acceptance,personal_auth)
      values(gen_random_uuid(),$1,'cliente@example.test','{"address":"Primera"}','[]',1,10000,'card','terms','auth') returning id`,
      [customer],
    );
    const claim = () => scalar("select tajiri_test_claim($1,true)", [box]);
    const approve = (id) =>
      db.query("select tajiri_test_settle($1,$2,'APPROVED',10000,'card')", [
        id,
        id,
      ]);
    const migration = await schema("store-admin-orders.sql");
    const first = await claim();
    await approve(first);
    await db.exec(migration);
    await db.query(
      "update tajiri_test_boxes set delivery=$1,due_at=now()-interval '1 day' where id=$2",
      [{ address: "Segunda" }, box],
    );
    const second = await claim();
    assert.equal(
      await scalar("select count(*)::int from tajiri_test_orders"),
      1,
    );
    await approve(second);
    await approve(second);
    await db.exec(migration);
    assert.equal(
      await scalar("select count(*)::int from tajiri_test_orders"),
      2,
    );
    assert.equal(
      await scalar(
        "select delivery->>'address' from tajiri_test_orders where id=$1",
        [first],
      ),
      "Primera",
    );
    assert.equal(
      await scalar(
        "select delivery->>'address' from tajiri_test_orders where id=$1",
        [second],
      ),
      "Segunda",
    );

    await db.exec("set role anon");
    await assert.rejects(db.query("select * from tajiri_test_orders"), {
      code: "42501",
    });
    await db.exec("reset role; set role authenticated");
    const identify = (id) =>
      db.query("select set_config('request.jwt.claim.sub',$1,false)", [id]);
    const advance = (to) =>
      db.query("select tajiri_admin_advance_order($1,$2)", [second, to]);
    await identify(customer);
    assert.equal(
      await scalar("select count(*)::int from tajiri_test_orders"),
      0,
    );
    await assert.rejects(advance("preparing"), { code: "42501" });
    await identify(admin);
    assert.equal(
      await scalar("select count(*)::int from tajiri_test_orders"),
      2,
    );
    await assert.rejects(
      db.query("update tajiri_test_orders set state='delivered'"),
      { code: "42501" },
    );
    await assert.rejects(advance("delivered"), { code: "PT409" });
    for (const state of ["preparing", "preparing", "shipped", "delivered"])
      await advance(state);
    await assert.rejects(advance("preparing"), { code: "PT409" });
    assert.equal(
      await scalar("select state from tajiri_test_orders where id=$1", [
        second,
      ]),
      "delivered",
    );
  } finally {
    await db.close();
  }
});

test("directorio de clientes: acceso privado, cuentas sin suscripción, cancelación y cobros por caja", async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role;
      create schema auth;
      create table auth.users(id uuid primary key default gen_random_uuid(), email text,
        created_at timestamptz default now(), deleted_at timestamptz, raw_user_meta_data jsonb default '{}');
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;`);
    for (const file of [
      "analytics-setup.sql",
      "store-sandbox.sql",
      "store-admin-customers.sql",
    ])
      await db.exec(
        await readFile(new URL("../supabase/" + file, import.meta.url), "utf8"),
      );
    const users =
      await db.query(`insert into auth.users(email,raw_user_meta_data) values
      ('admin@test.invalid','{}'),('ana@test.invalid','{"name":"Ana Pérez","city":"Cali"}'),
      ('nuevo@test.invalid','{}') returning id`);
    const [admin, customer, fresh] = users.rows.map((row) => row.id);
    await db.query("insert into tajiri_admins values ($1)", [admin]);
    const boxes = await db.query(
      `insert into tajiri_test_boxes
      (id,customer,email,delivery,items,months,amount,method,acceptance,personal_auth,state)
      select gen_random_uuid(),$1,'ana@test.invalid','{}','[{"name":"Dúo"}]',1,10000,'card','terms','auth',s
      from unnest(array['cancelled','failed','active','pending']) s returning id,state`,
      [customer],
    );
    const box = Object.fromEntries(
      boxes.rows.map((row) => [row.state, row.id]),
    );
    await db.query(
      `insert into tajiri_test_charges(box,due_at,status,lease_until,created_at) values
      ($1,now(),'APPROVED',now(),now()),
      ($2,now()-interval '1 month','APPROVED',now(),now()-interval '1 month'),
      ($2,now(),'DECLINED',now(),now()),
      ($3,now(),'APPROVED',now(),now()), ($4,now(),'PENDING',now(),now())`,
      [box.cancelled, box.failed, box.active, box.pending],
    );
    const list = async (search = "", state = "", page = 0) =>
      (
        await db.query("select * from tajiri_admin_customers($1,$2,$3)", [
          search,
          state,
          page,
        ])
      ).rows;
    const identify = (id) =>
      db.query("select set_config('request.jwt.claim.sub',$1,false)", [id]);
    await db.exec("set role anon");
    await assert.rejects(list(), { code: "42501" });
    await db.exec("reset role; set role authenticated");
    await identify(customer);
    await assert.rejects(list(), { code: "42501" });
    await identify(admin);
    assert.deepEqual(
      (await list()).map((row) => row.id).sort(),
      [admin, customer, fresh].sort(),
    );
    const [ana] = await list("PÉREZ", "cancelled");
    assert.equal(ana.city, "Cali");
    const statuses = Object.fromEntries(
      ana.subscriptions.map((s) => [
        s.state,
        [s.last_charge, s.approved_count],
      ]),
    );
    assert.deepEqual(statuses, {
      active: ["APPROVED", 1],
      failed: ["DECLINED", 1],
      cancelled: ["APPROVED", 1],
      pending: ["PENDING", 0],
    });
    assert.equal(
      ana.subscriptions.find((s) => s.state === "active").renewal_due,
      true,
    );
    const [empty] = await list("NUEVO@", "none");
    assert.equal(empty.id, fresh);
    assert.deepEqual(empty.subscriptions, []);
    assert.deepEqual(await list("%"), []);
    await assert.rejects(list("", "bad"), { code: "22023" });
    await db.exec(
      "reset role; insert into auth.users(email) select n || '@test.invalid' from generate_series(1,22) n; set role authenticated",
    );
    const firstPage = await list(),
      secondPage = await list("", "", 1);
    assert.equal(firstPage.length, 21);
    assert.equal(secondPage.length, 5);
    assert.equal(firstPage[20].id, secondPage[0].id);
    assert.equal(
      new Set([...firstPage.slice(0, 20), ...secondPage].map((c) => c.id)).size,
      25,
    );
  } finally {
    await db.close();
  }
});

test("la migración de paquetes se puede repetir y reserva la escritura al servidor", async () => {
  const db = new PGlite();
  try {
    await db.exec(
      "create role anon; create role authenticated; create role service_role; create table public.tajiri_admins(user_id uuid primary key)",
    );
    const schema = await readFile(
      new URL("../supabase/store-admin-packages.sql", import.meta.url),
      "utf8",
    );
    await db.exec(schema);
    await db.exec(
      "insert into tajiri_test_catalog_packages values ('fixture','Prueba','[{\"id\":\"sara-dulce\",\"quantity\":1}]',1,true)",
    );
    await db.exec(schema);
    assert.equal(
      (await db.query("select archived from tajiri_test_catalog_packages"))
        .rows[0].archived,
      true,
    );
    for (const role of ["anon", "authenticated", "service_role"]) {
      const { rows } = await db.query(
        "select has_table_privilege($1,'tajiri_test_catalog_packages','INSERT') as allowed",
        [role],
      );
      assert.equal(rows[0].allowed, role === "service_role");
    }
    const productSchema = await readFile(
      new URL("../supabase/store-admin-products.sql", import.meta.url),
      "utf8",
    );
    await db.exec(productSchema);
    await db.exec(productSchema);
    for (const role of ["anon", "authenticated", "service_role"]) {
      const { rows } = await db.query(
        "select has_table_privilege($1,'tajiri_test_catalog_products','UPDATE') as allowed",
        [role],
      );
      assert.equal(rows[0].allowed, role === "service_role");
    }
  } finally {
    await db.close();
  }
});

test("entregas: fechas habilitadas, mínimos, plazo, precios, reintentos e idempotencia", async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role; create schema auth;
 create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql as $$select null::uuid$$;`);
    for (const file of [
      "analytics-setup.sql",
      "store-sandbox.sql",
      "store-admin-orders.sql",
      "store-fulfillment.sql",
      "store-fulfillment.sql",
    ])
      await db.exec(
        await readFile(new URL("../supabase/" + file, import.meta.url), "utf8"),
      );
    const scalar = async (sql, args = []) =>
      Object.values((await db.query(sql, args)).rows[0])[0];
    assert.equal(
      await scalar(
        "select tajiri_test_next_day(tajiri_test_next_day('2027-01-31','2027-01-31','monthly',null),'2027-01-31','monthly',null)::text",
      ),
      "2027-03-31",
    );
    assert.equal(
      await scalar(
        "select tajiri_test_next_day('2028-01-31','2028-01-31','monthly',null)::text",
      ),
      "2028-02-29",
    );
    const user = await scalar(
      "insert into auth.users values(gen_random_uuid()) returning id",
    );
    const day = await scalar(
      "select ((now() at time zone 'America/Bogota')::date+10)::text",
    );
    const items = [
      {
        id: "pack",
        name: "Pack",
        quantity: 1,
        price: 50000,
        contents: [
          { id: "su-kukayo", name: "Su-Kukayo", quantity: 10, unitPrice: 5000 },
        ],
      },
    ];
    const create = (method, amount = 5000000) =>
      scalar(
        `insert into tajiri_test_boxes(id,customer,email,delivery,items,amount,frequency,method,acceptance,personal_auth,first_day)
 values(gen_random_uuid(),$1,'cliente@example.test','{"city":"Bucaramanga","address":"Calle 1"}',$2,$3,'monthly',$4,'t','p',$5) returning id`,
        [user, JSON.stringify(items), amount, method, day],
      );
    await assert.rejects(create("card"), /fecha/);
    await db.query("insert into tajiri_test_delivery_days values($1)", [day]);
    await assert.rejects(create("card", 4999900), /mínimo/);
    const card = await create("card"),
      pse = await create("pse");
    const claim = (id, manual) =>
      scalar("select tajiri_test_claim($1,$2)", [id, manual]);
    const settle = (ref, status, method) =>
      scalar("select tajiri_test_settle($1,$2,$3,5000000,$4)", [
        ref,
        ref,
        status,
        method,
      ]);
    const change = (id, action, data = {}, owner = user) =>
      scalar("select tajiri_test_change($1,$2,$3,$4,null)", [
        owner,
        id,
        action,
        JSON.stringify(data),
      ]);
    await assert.rejects(
      change(card, "cancel", {}, "00000000-0000-0000-0000-000000000000"),
      /encontrada/,
    );
    await change(card, "pause");
    assert.equal(await claim(card, true), null);
    await change(card, "resume");
    await db.query("update tajiri_test_boxes set due_at=now() where id=$1", [
      card,
    ]);
    const ref = await claim(card, false);
    assert.ok(ref);
    assert.equal(await claim(card, false), null);
    await settle(ref, "APPROVED", "card");
    await settle(ref, "APPROVED", "card");
    const order = await scalar(
      "select row_to_json(o) from tajiri_test_orders o where box=$1",
      [card],
    );
    assert.equal(order.delivery_day, day);
    assert.equal(order.items[0].contents[0].unitPrice, 5000);
    assert.equal(
      await scalar(
        "select count(*)::int from tajiri_test_orders where box=$1",
        [card],
      ),
      1,
    );
    assert.equal(await claim(pse, false), null);
    const firstPse = await claim(pse, true);
    await settle(firstPse, "APPROVED", "pse");
    await db.query(
      "update tajiri_test_boxes set delivery_day=(now() at time zone 'America/Bogota')::date+1,due_at=now() where id=$1",
      [pse],
    );
    assert.match(
      await change(pse, "delivery", { city: "Girón", address: "Calle 2" }),
      /siguiente/,
    );
    assert.equal(await claim(pse, false), null);
    const second = await claim(pse, true);
    await settle(second, "APPROVED", "pse");
    assert.equal(
      await scalar(
        "select delivery->>'address' from tajiri_test_orders where id=$1",
        [second],
      ),
      "Calle 1",
    );
    assert.equal(
      await scalar(
        "select delivery->>'address' from tajiri_test_boxes where id=$1",
        [pse],
      ),
      "Calle 2",
    );
    await change(pse, "cancel");
    assert.equal(await claim(pse, true), null);
    await db.query("update tajiri_test_boxes set due_at=now() where id=$1", [
      card,
    ]);
    const renewalRef = await claim(card, false);
    assert.ok(renewalRef);
    await settle(renewalRef, "APPROVED", "card");
    await settle(renewalRef, "APPROVED", "card");
    assert.equal(
      await scalar(
        "select count(*)::int from tajiri_test_orders where box=$1",
        [card],
      ),
      2,
    );
    await db.query("update tajiri_test_boxes set due_at=now() where id=$1", [
      card,
    ]);
    for (let i = 1; i <= 3; i++) {
      const attempt = await claim(card, false);
      assert.ok(attempt);
      await settle(attempt, "DECLINED", "card");
      assert.match(
        await scalar("select notice from tajiri_test_charges where id=$1", [
          attempt,
        ]),
        new RegExp(i + " de 3"),
      );
      if (i < 3)
        await db.query(
          "update tajiri_test_boxes set retry_at=now() where id=$1",
          [card],
        );
    }
    assert.equal(await claim(card, true), null);
    assert.equal(await claim(card, false), null);
    assert.equal(
      await scalar(
        "select count(*)::int from tajiri_test_orders where box=$1",
        [card],
      ),
      2,
    );
  } finally {
    await db.close();
  }
});

test("el editor conserva los precios contratados y exige el mínimo también al modificar", async () => {
  const { editQuote } =
    await import("../src/components/store/subscription-items.ts");
  const { storeProducts } =
    await import("../src/components/store/store-data.ts");
  const { covered } = await import("../src/components/store/fulfillment.ts");
  const existing = [
    {
      quantity: 1,
      contents: [{ id: "sara-dulce", quantity: 25, unitPrice: 2000 }],
    },
  ];
  const updated = storeProducts.map((p) => ({
    ...p,
    price: p.id === "sara-dulce" ? 3100 : p.price,
  }));
  assert.equal(
    editQuote("id", [{ id: "sara-dulce", quantity: 25 }], existing, updated)
      .amount,
    5000000,
  );
  assert.throws(
    () =>
      editQuote("id", [{ id: "sara-dulce", quantity: 24 }], existing, updated),
    /mínimo/,
  );
  assert.equal(covered("  GIRON "), true);
  assert.equal(covered("Bogotá"), false);
});
