import { test } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import { offerWindow } from "../../packages/core/offer-window.mjs";

const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const COMPANY = id(1),
  OWNER = id(2),
  CREW = id(3),
  OTHER_CREW = id(4),
  HOMEOWNER = id(5),
  APPROVER = id(6),
  VIEWER = id(7),
  CUSTOMER = id(10),
  PLAN = id(20),
  JOB = id(30),
  NEXT_JOB = id(31),
  TODAY_JOB = id(32);

const catalog = {
  services: [
    { id: "mow", name: "Mowing", mode: "area", priceCents: 800 },
    {
      id: "edge",
      name: "Edging",
      mode: "fixed",
      priceCents: 1500,
      addOn: { offerable: true, plannedMinutes: 15, offerWith: ["mow"] },
    },
    {
      id: "leaf",
      name: "Leaf cleanup",
      mode: "fixed",
      priceCents: 4000,
      addOn: { offerable: true, plannedMinutes: 30, offerWith: ["aerate"] },
    },
    {
      id: "aerate",
      name: "Aeration",
      mode: "fixed",
      priceCents: 9000,
      addOn: { offerable: false },
    },
    {
      id: "hedge",
      name: "Hedge trim",
      mode: "fixed",
      priceCents: 3000,
      addOn: { offerable: true, plannedMinutes: 20, requiresOwnerReview: true },
    },
  ],
};

async function setup() {
  const db = new PGlite();
  await db.exec(`create role anon;create role authenticated;create role service_role;
 create schema auth;create table auth.users(id uuid primary key);
 insert into auth.users values('${OWNER}'),('${CREW}'),('${OTHER_CREW}'),('${HOMEOWNER}'),('${APPROVER}'),('${VIEWER}');
 create table mow_crew_companies(id uuid primary key,owner_id uuid,name text,communication_timezone text);
 create table mow_crews(id uuid primary key,company_id uuid,unique(company_id,id));
 create table mow_crew_members(company_id uuid,user_id uuid,role text,crew_id uuid);
 create table mow_customers(id uuid primary key,company_id uuid references mow_crew_companies(id),name text,address text,city text,latitude double precision,longitude double precision,unique(company_id,id));
 create table mow_customer_access(company_id uuid,customer_id uuid,user_id uuid,primary key(company_id,customer_id,user_id));
 create table mow_owner_settings(company_id uuid primary key,revision integer not null default 1,catalog jsonb not null);
 create table mow_service_plans(id uuid primary key,company_id uuid,customer_id uuid,unique(company_id,id));
 create table mow_crew_jobs(id uuid primary key,company_id uuid references mow_crew_companies(id),customer_id uuid,plan_id uuid,crew_id uuid,assigned_to uuid,
  service_date date,scheduled_time time,status text not null default 'scheduled',cancelled_at timestamptz,planned_minutes integer not null default 45,
  price_cents integer not null default 4500,services text[] not null default array['Mow','Blow'],updated_at timestamptz not null default now());
 create table mow_homeowner_subscriptions(plan_id uuid primary key,company_id uuid,customer_id uuid);
 create table mow_customer_quotes(id uuid primary key,company_id uuid,customer_id uuid,job_id uuid);
 create table mow_visit_proposals(id uuid primary key,company_id uuid,customer_id uuid,job_id uuid);
 create table mow_yard_assessments(id uuid primary key,company_id uuid,job_id uuid);
 create table mow_yard_offers(id uuid primary key,company_id uuid,customer_id uuid,assessment_id uuid);
 create table mow_customer_invoices(id uuid primary key,company_id uuid,customer_id uuid,job_id uuid);
 insert into mow_crew_companies values('${COMPANY}','${OWNER}','Fixture Lawn','UTC');
 insert into mow_crews values('${id(90)}','${COMPANY}'),('${id(91)}','${COMPANY}');
 insert into mow_crew_members values('${COMPANY}','${OWNER}','owner','${id(90)}'),('${COMPANY}','${CREW}','member','${id(90)}'),('${COMPANY}','${OTHER_CREW}','member','${id(91)}');
 insert into mow_customers values('${CUSTOMER}','${COMPANY}','Pat','12 Elm St','Galloway, OH',39.9,-83.2);
 insert into mow_customer_access values('${COMPANY}','${CUSTOMER}','${HOMEOWNER}');
 insert into mow_owner_settings(company_id,catalog) values('${COMPANY}','${JSON.stringify(catalog)}');
 insert into mow_service_plans values('${PLAN}','${COMPANY}','${CUSTOMER}');
 insert into mow_crew_jobs(id,company_id,customer_id,plan_id,crew_id,assigned_to,service_date,scheduled_time) values
  ('${JOB}','${COMPANY}','${CUSTOMER}','${PLAN}','${id(90)}','${CREW}',current_date+3,'10:00'),
  ('${NEXT_JOB}','${COMPANY}','${CUSTOMER}','${PLAN}','${id(90)}','${CREW}',current_date+10,'10:00'),
  ('${TODAY_JOB}','${COMPANY}','${CUSTOMER}','${PLAN}','${id(90)}','${CREW}',current_date,'23:59');
 insert into mow_homeowner_subscriptions values('${PLAN}','${COMPANY}','${CUSTOMER}');
 insert into mow_customer_quotes values('${id(40)}','${COMPANY}','${CUSTOMER}',null);
 insert into mow_visit_proposals values('${id(41)}','${COMPANY}','${CUSTOMER}','${JOB}');
 insert into mow_yard_assessments values('${id(42)}','${COMPANY}','${JOB}');
 insert into mow_yard_offers values('${id(43)}','${COMPANY}','${CUSTOMER}','${id(42)}');
 insert into mow_customer_invoices values('${id(44)}','${COMPANY}','${CUSTOMER}','${JOB}');`);
  await db.exec(
    await readFile(
      new URL(
        "../../supabase/migrations/20261218150000_properties_and_timed_offers.sql",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  return db;
}

const one = async (db, sql, params = []) =>
  (await db.query(sql, params)).rows[0];
const create = (db, actor, payload) =>
  db
    .query("select mow_offer_create($1,$2,$3::jsonb) r", [
      actor,
      COMPANY,
      JSON.stringify(payload),
    ])
    .then((x) => x.rows[0].r);
const respond = (db, actor, request, accept) =>
  db
    .query("select mow_offer_respond($1,$2,$3::jsonb) r", [
      actor,
      request,
      JSON.stringify({ accept, device: "test" }),
    ])
    .then((x) => x.rows[0].r);
const edge = { service_id: "edge", price_cents: 1500, planned_minutes: 15 };

test("every existing customer gets a primary property and related rows are linked", async () => {
  const db = await setup();
  try {
    const p = await one(
      db,
      "select id,line1,city,is_primary from mow_properties where customer_id=$1",
      [CUSTOMER],
    );
    assert.deepEqual(
      [p.line1, p.city, p.is_primary],
      ["12 Elm St", "Galloway, OH", true],
    );
    for (const table of [
      "mow_crew_jobs",
      "mow_service_plans",
      "mow_homeowner_subscriptions",
      "mow_customer_quotes",
      "mow_visit_proposals",
      "mow_yard_assessments",
      "mow_yard_offers",
      "mow_customer_invoices",
    ]) {
      const r = await one(
        db,
        `select count(*)::int n,count(*) filter (where property_id=$1)::int linked from ${table}`,
        [p.id],
      );
      assert.equal(r.linked, r.n, `${table} linked`);
    }
    // Legacy Office edits keep the primary property in step, and new customers get one.
    await db.query("update mow_customers set address='14 Elm St' where id=$1", [
      CUSTOMER,
    ]);
    assert.equal(
      (await one(db, "select line1 from mow_properties where id=$1", [p.id]))
        .line1,
      "14 Elm St",
    );
    await db.query(
      `insert into mow_customers values('${id(11)}','${COMPANY}','Sam','9 Oak Ave','Galloway, OH',null,null)`,
    );
    const second = await one(
      db,
      "select id from mow_properties where customer_id=$1 and is_primary",
      [id(11)],
    );
    assert.ok(second.id);
    // A job cannot point at another customer's property.
    await assert.rejects(
      db.query(
        `insert into mow_crew_jobs(id,company_id,customer_id,property_id,service_date,scheduled_time) values('${id(33)}','${COMPANY}','${CUSTOMER}','${second.id}',current_date+1,'09:00')`,
      ),
      /another customer/,
    );
    // Browser roles have no access to the new tables or functions.
    const priv = await one(
      db,
      `select has_table_privilege('authenticated','mow_properties','select') t,
              has_function_privilege('anon','mow_offer_create(uuid,uuid,jsonb)','execute') f,
              has_function_privilege('service_role','mow_offer_create(uuid,uuid,jsonb)','execute') s`,
    );
    assert.deepEqual([priv.t, priv.f, priv.s], [false, false, true]);
  } finally {
    await db.close();
  }
});

test("offer settings default, are owner-only, versioned, range-checked and logged", async () => {
  const db = await setup();
  try {
    const d = (
      await one(db, "select mow_offer_settings_effective($1) s", [COMPANY])
    ).s;
    assert.equal(d.addon_owner_review, "every_addon");
    assert.equal(d.property_invoicing, "per_property");
    assert.equal(d.onsite_response_minutes, 20);
    assert.equal(d.approach_offer_fallback_minutes, 15);
    const save = (actor, rev, p) =>
      db.query("select mow_offer_settings_save($1,$2,$3,$4::jsonb) s", [
        actor,
        COMPANY,
        rev,
        JSON.stringify(p),
      ]);
    await assert.rejects(
      save(CREW, 0, { onsite_response_minutes: 30 }),
      /Owner access/,
    );
    await assert.rejects(
      save(OWNER, 0, { onsite_response_minutes: 61 }),
      /check/,
    );
    const saved = (await save(OWNER, 0, { onsite_response_minutes: 30 }))
      .rows[0].s;
    assert.equal(saved.onsite_response_minutes, 30);
    await assert.rejects(
      save(OWNER, 0, { addon_owner_review: "automatic" }),
      /Settings changed/,
    );
    assert.equal(
      (await one(db, "select count(*)::int n from mow_offer_settings_log")).n,
      1,
    );
  } finally {
    await db.close();
  }
});

test("AI offers close halfway to the visit, respect weather and service types, and need owner review", async () => {
  const db = await setup();
  try {
    const job = await one(
      db,
      "select (service_date+scheduled_time) at time zone 'UTC' t from mow_crew_jobs where id=$1",
      [JOB],
    );
    await assert.rejects(
      create(db, CREW, {
        kind: "ai_recommendation",
        job_id: JOB,
        items: [edge],
      }),
      /Owner access/,
    );
    await assert.rejects(
      create(db, OWNER, {
        kind: "ai_recommendation",
        job_id: JOB,
        weather_status: "blocked",
        items: [edge],
      }),
      /Weather hold/,
    );
    await assert.rejects(
      create(db, OWNER, {
        kind: "ai_recommendation",
        job_id: JOB,
        items: [
          { service_id: "aerate", price_cents: 9000, planned_minutes: 60 },
        ],
      }),
      /not offered as an add-on/,
    );
    await assert.rejects(
      create(db, OWNER, {
        kind: "ai_recommendation",
        job_id: JOB,
        items: [{ service_id: "leaf", price_cents: 4000, planned_minutes: 30 }],
      }),
      /this type of visit/,
    );
    await assert.rejects(
      create(db, OWNER, {
        kind: "ai_recommendation",
        job_id: JOB,
        items: [{ ...edge, planned_minutes: 5 }],
      }),
      /must match the service type/,
    );
    await assert.rejects(
      create(db, OWNER, {
        kind: "ai_recommendation",
        job_id: JOB,
        items: [{ ...edge, custom_price: true }],
      }),
      /only for on-site/,
    );
    await db.query(
      "update mow_crew_jobs set services=array['Mow','Edging'] where id=$1",
      [NEXT_JOB],
    );
    await assert.rejects(
      create(db, OWNER, {
        kind: "ai_recommendation",
        job_id: NEXT_JOB,
        items: [edge],
      }),
      /already part of this visit/,
    );
    const offer = await create(db, OWNER, {
      kind: "ai_recommendation",
      job_id: JOB,
      source_id: id(43),
      weather_status: "review",
      items: [edge],
    });
    const r = await one(
      db,
      "select offered_at,deadline_at,window_rule from mow_approval_requests where id=$1",
      [offer.id],
    );
    const expected = offerWindow({
      kind: "ai_recommendation",
      offeredAt: r.offered_at,
      arrivalAt: job.t,
    });
    assert.equal(r.window_rule, "halfway");
    assert.equal(r.deadline_at.getTime(), expected.deadlineAt.getTime());

    await db.query(
      `insert into mow_property_contacts(company_id,property_id,user_id,role) select company_id,id,'${VIEWER}','viewer' from mow_properties where customer_id='${CUSTOMER}'`,
    );
    await assert.rejects(respond(db, VIEWER, offer.id, []), /Approver access/);
    const item = await one(
      db,
      "select id from mow_offer_items where request_id=$1",
      [offer.id],
    );
    const res = await respond(db, HOMEOWNER, offer.id, [item.id]);
    assert.deepEqual(res, {
      accepted: 1,
      auto_confirmed: 0,
      awaiting_owner: 1,
    });
    assert.equal(
      (
        await one(db, "select price_cents from mow_crew_jobs where id=$1", [
          JOB,
        ])
      ).price_cents,
      4500,
    );
    await assert.rejects(
      respond(db, HOMEOWNER, offer.id, [item.id]),
      /Offer closed/,
    );

    const review = (decision, target = null) =>
      db.query("select mow_offer_review($1,$2,$3,$4,$5) r", [
        OWNER,
        COMPANY,
        item.id,
        decision,
        target,
      ]);
    await assert.rejects(
      db.query("select mow_offer_review($1,$2,$3,'confirm',null)", [
        CREW,
        COMPANY,
        item.id,
      ]),
      /Owner access/,
    );
    await review("confirm");
    const j = await one(
      db,
      "select price_cents,planned_minutes,services from mow_crew_jobs where id=$1",
      [JOB],
    );
    assert.deepEqual(
      [j.price_cents, j.planned_minutes, j.services],
      [6000, 60, ["Mow", "Blow", "Edging"]],
    );
  } finally {
    await db.close();
  }
});

test("automatic mode confirms catalog-price add-ons, but per-service review still applies", async () => {
  const db = await setup();
  try {
    await db.query(
      'select mow_offer_settings_save($1,$2,0,\'{"addon_owner_review":"automatic"}\'::jsonb)',
      [OWNER, COMPANY],
    );
    await db.query(
      `insert into mow_property_contacts(company_id,property_id,user_id,role) select company_id,id,'${APPROVER}','approver' from mow_properties where customer_id='${CUSTOMER}'`,
    );
    const offer = await create(db, OWNER, {
      kind: "ai_recommendation",
      job_id: JOB,
      items: [
        edge,
        { service_id: "hedge", price_cents: 3000, planned_minutes: 20 },
      ],
    });
    const items = (
      await db.query(
        "select id,service_id from mow_offer_items where request_id=$1 order by service_id",
        [offer.id],
      )
    ).rows;
    const res = await respond(
      db,
      APPROVER,
      offer.id,
      items.map((i) => i.id),
    );
    assert.deepEqual(res, {
      accepted: 2,
      auto_confirmed: 1,
      awaiting_owner: 1,
    });
    const states = (
      await db.query(
        "select service_id,state,auto_confirmed from mow_offer_items where request_id=$1 order by service_id",
        [offer.id],
      )
    ).rows;
    assert.deepEqual(
      states.map((s) => [s.service_id, s.state, s.auto_confirmed]),
      [
        ["edge", "owner_confirmed", true],
        ["hedge", "customer_accepted", false],
      ],
    );
    assert.equal(
      (
        await one(db, "select price_cents from mow_crew_jobs where id=$1", [
          JOB,
        ])
      ).price_cents,
      6000,
    );
  } finally {
    await db.close();
  }
});

test("stops-away offers use the route planner's live estimate, else 15 minutes, once per visit", async () => {
  const db = await setup();
  try {
    await assert.rejects(
      create(db, OWNER, {
        kind: "approaching_offer",
        job_id: TODAY_JOB,
        items: [edge],
      }),
      /route notice worker/,
    );
    const fallback = await create(db, null, {
      kind: "approaching_offer",
      job_id: TODAY_JOB,
      items: [edge],
    });
    assert.equal(fallback.window_rule, "fallback");
    const r = await one(
      db,
      "select extract(epoch from deadline_at-offered_at)::int s from mow_approval_requests where id=$1",
      [fallback.id],
    );
    assert.equal(r.s, 900);
    await assert.rejects(
      create(db, null, {
        kind: "approaching_offer",
        job_id: TODAY_JOB,
        items: [edge],
      }),
      /duplicate key/,
    );

    await db.exec(
      "delete from mow_offer_items; delete from mow_approval_requests",
    );
    await assert.rejects(
      db.query(
        "select mow_job_set_estimate($1,$2,now()+interval '1 hour','guess')",
        [COMPANY, TODAY_JOB],
      ),
      /Invalid estimate source/,
    );
    await db.query(
      "select mow_job_set_estimate($1,$2,now()+interval '1 hour','live_route')",
      [COMPANY, TODAY_JOB],
    );
    const live = await create(db, null, {
      kind: "approaching_offer",
      job_id: TODAY_JOB,
      items: [edge],
    });
    assert.equal(live.window_rule, "halfway");
    const w = await one(
      db,
      "select extract(epoch from deadline_at-offered_at)::int s from mow_approval_requests where id=$1",
      [live.id],
    );
    assert.ok(Math.abs(w.s - 1800) <= 2, `about 30 minutes, got ${w.s}`);

    // A new time from the planner or the owner resets the estimate.
    await db.query(
      "update mow_crew_jobs set scheduled_time='23:58' where id=$1",
      [TODAY_JOB],
    );
    assert.equal(
      (
        await one(db, "select estimate_source from mow_crew_jobs where id=$1", [
          TODAY_JOB,
        ])
      ).estimate_source,
      "scheduled",
    );
  } finally {
    await db.close();
  }
});

test("server clock closes windows; crew start, weather moves and cancellations close offers", async () => {
  const db = await setup();
  try {
    const a = await create(db, OWNER, {
      kind: "ai_recommendation",
      job_id: JOB,
      items: [edge],
    });
    await db.query(
      "update mow_approval_requests set offered_at=now()-interval '2 hours',deadline_at=now()-interval '1 second' where id=$1",
      [a.id],
    );
    await assert.rejects(respond(db, HOMEOWNER, a.id, []), /window_closed/);
    assert.equal((await one(db, "select mow_offer_close_due() n")).n, 1);
    const closed = await one(
      db,
      "select state,close_reason from mow_approval_requests where id=$1",
      [a.id],
    );
    assert.deepEqual(
      [closed.state, closed.close_reason],
      ["expired", "deadline"],
    );
    assert.equal(
      (
        await one(db, "select state from mow_offer_items where request_id=$1", [
          a.id,
        ])
      ).state,
      "expired",
    );

    // Moving the visit to another day (e.g. a weather delay) withdraws open offers; a time-only change does not.
    const b = await create(db, OWNER, {
      kind: "ai_recommendation",
      job_id: NEXT_JOB,
      items: [edge],
    });
    await db.query(
      "update mow_crew_jobs set scheduled_time='11:00' where id=$1",
      [NEXT_JOB],
    );
    assert.equal(
      (
        await one(db, "select state from mow_approval_requests where id=$1", [
          b.id,
        ])
      ).state,
      "open",
    );
    await db.query(
      "update mow_crew_jobs set service_date=service_date+1 where id=$1",
      [NEXT_JOB],
    );
    const moved = await one(
      db,
      "select state,close_reason from mow_approval_requests where id=$1",
      [b.id],
    );
    assert.deepEqual(
      [moved.state, moved.close_reason],
      ["withdrawn", "visit_rescheduled"],
    );

    // Crew starting the visit closes an open offer straight away.
    const c = await create(db, null, {
      kind: "approaching_offer",
      job_id: TODAY_JOB,
      items: [edge],
    });
    await db.query("update mow_crew_jobs set status='arrived' where id=$1", [
      TODAY_JOB,
    ]);
    await assert.rejects(respond(db, HOMEOWNER, c.id, []), /window_closed/);
    await db.query("select mow_offer_close_due()");
    assert.equal(
      (
        await one(
          db,
          "select close_reason from mow_approval_requests where id=$1",
          [c.id],
        )
      ).close_reason,
      "crew_started",
    );
  } finally {
    await db.close();
  }
});

test("on-site proposals: assigned crew only, configurable window, custom price forces review, unreviewed work moves to next visit", async () => {
  const db = await setup();
  try {
    await assert.rejects(
      create(db, CREW, {
        kind: "onsite_proposal",
        job_id: TODAY_JOB,
        items: [edge],
      }),
      /on site/,
    );
    await db.query(
      "update mow_crew_jobs set status='in_progress' where id=$1",
      [TODAY_JOB],
    );
    await assert.rejects(
      create(db, OTHER_CREW, {
        kind: "onsite_proposal",
        job_id: TODAY_JOB,
        items: [edge],
      }),
      /Not assigned/,
    );
    await db.query(
      'select mow_offer_settings_save($1,$2,0,\'{"onsite_response_minutes":30,"addon_owner_review":"automatic"}\'::jsonb)',
      [OWNER, COMPANY],
    );
    const p = await create(db, CREW, {
      kind: "onsite_proposal",
      job_id: TODAY_JOB,
      source_id: id(41),
      weather_status: "blocked",
      items: [{ ...edge, price_cents: 2500, custom_price: true }],
    });
    const r = await one(
      db,
      "select window_rule,extract(epoch from deadline_at-offered_at)::int s from mow_approval_requests where id=$1",
      [p.id],
    );
    assert.deepEqual([r.window_rule, r.s], ["onsite", 1800]);
    const item = await one(
      db,
      "select id,requires_owner_review from mow_offer_items where request_id=$1",
      [p.id],
    );
    assert.equal(item.requires_owner_review, true);
    await respond(db, HOMEOWNER, p.id, [item.id]);

    // The visit finishes before the owner reviews: nothing is added to it; the owner moves it to the next visit.
    await db.query("update mow_crew_jobs set status='completed' where id=$1", [
      TODAY_JOB,
    ]);
    await assert.rejects(
      db.query("select mow_offer_review($1,$2,$3,'confirm',null)", [
        OWNER,
        COMPANY,
        item.id,
      ]),
      /Move it to the next visit/,
    );
    await assert.rejects(
      db.query("select mow_offer_review($1,$2,$3,'next_visit',$4)", [
        OWNER,
        COMPANY,
        item.id,
        TODAY_JOB,
      ]),
      /upcoming visit at the same property/,
    );
    await db.query("select mow_offer_review($1,$2,$3,'next_visit',$4)", [
      OWNER,
      COMPANY,
      item.id,
      NEXT_JOB,
    ]);
    const moved = await one(
      db,
      "select state,applied_job_id from mow_offer_items where id=$1",
      [item.id],
    );
    assert.deepEqual(
      [moved.state, moved.applied_job_id],
      ["moved_to_next_visit", NEXT_JOB],
    );
    assert.equal(
      (
        await one(db, "select price_cents from mow_crew_jobs where id=$1", [
          NEXT_JOB,
        ])
      ).price_cents,
      7000,
    );
    assert.equal(
      (
        await one(db, "select price_cents from mow_crew_jobs where id=$1", [
          TODAY_JOB,
        ])
      ).price_cents,
      4500,
    );
  } finally {
    await db.close();
  }
});

test("gate codes and access notes: owner always, assigned crew on the visit day only", async () => {
  const db = await setup();
  try {
    await db.query(
      `insert into mow_property_access(property_id,company_id,gate_code,pets) select id,company_id,'4321','Dog in back yard' from mow_properties where customer_id='${CUSTOMER}'`,
    );
    const access = (actor, job) =>
      db
        .query("select mow_property_access_for_job($1,$2) a", [actor, job])
        .then((x) => x.rows[0].a);
    assert.equal((await access(CREW, TODAY_JOB)).gate_code, "4321");
    assert.equal((await access(OWNER, JOB)).pets, "Dog in back yard");
    await assert.rejects(access(CREW, JOB), /on the visit day/);
    await assert.rejects(access(OTHER_CREW, TODAY_JOB), /Not assigned/);
    await assert.rejects(access(HOMEOWNER, TODAY_JOB), /Not assigned/);
  } finally {
    await db.close();
  }
});

test("database and shared app window rule agree", async () => {
  const db = await setup();
  try {
    const settings = {
      offer_window_fraction: 0.5,
      offer_min_window_minutes: 10,
      approach_offer_fallback_minutes: 15,
      onsite_response_minutes: 20,
    };
    const cases = [
      [
        "ai_recommendation",
        "2026-12-14T15:00:00Z",
        "2026-12-17T15:00:00Z",
        false,
      ],
      [
        "approaching_offer",
        "2026-12-17T14:00:00Z",
        "2026-12-17T15:00:00Z",
        true,
      ],
      ["approaching_offer", "2026-12-17T14:00:00Z", null, false],
      ["onsite_proposal", "2026-12-17T14:00:00Z", null, false],
      [
        "approaching_offer",
        "2026-12-17T14:00:00Z",
        "2026-12-17T14:15:00Z",
        true,
      ],
    ];
    for (const [kind, offeredAt, arrivalAt, liveEstimate] of cases) {
      let js, sql;
      try {
        js = offerWindow({
          kind,
          offeredAt,
          arrivalAt,
          liveEstimate,
          settings,
        });
      } catch (e) {
        js = e.message;
      }
      try {
        const r = await one(
          db,
          "select * from mow_offer_window($1,$2,$3,$4,$5::jsonb)",
          [kind, offeredAt, arrivalAt, liveEstimate, JSON.stringify(settings)],
        );
        sql = { deadlineAt: r.deadline_at, rule: r.window_rule };
      } catch (e) {
        sql = e.message;
      }
      assert.deepEqual(sql, js, kind);
    }
  } finally {
    await db.close();
  }
});
