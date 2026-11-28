import { openDatabase } from './database.mjs'
import { createAccounts } from './modules/accounts/service.mjs'
import { createTeamJobs } from './modules/team-jobs/service.mjs'

if (process.env.NODE_ENV === 'production') {
  console.error('Refusing to run local test seed script in production.')
  process.exit(1)
}

const dbPath = process.env.INVENTORY_DB_PATH || 'var/inventory.sqlite'
const testPassword = process.env.SEED_TEST_PASSWORD || 'TestPass1234!'
const seedAccounts = [
  { key: 'owner', name: 'F0 Admin Owner', email: 'f0.admin@smartsales.local', role: 'owner' },
  {
    key: 'leader1',
    name: 'F1 Leader Phones',
    email: 'f1.leader1@smartsales.local',
    role: 'manager',
  },
  {
    key: 'leader2',
    name: 'F1 Leader Laptops',
    email: 'f1.leader2@smartsales.local',
    role: 'manager',
  },
  { key: 'member1', name: 'F2 Member One', email: 'f2.member1@smartsales.local', role: 'staff' },
  { key: 'member2', name: 'F2 Member Two', email: 'f2.member2@smartsales.local', role: 'staff' },
]

const db = openDatabase(dbPath)
try {
  const accounts = createAccounts(db)
  const teamJobs = createTeamJobs(db)

  let ownerAccount
  const existingOwner = db
    .prepare(
      `SELECT u.id AS userId, u.tenant_id AS tenantId, u.role
      FROM account_credentials c JOIN users u ON u.id=c.user_id AND u.tenant_id=c.tenant_id
      WHERE c.email=?`,
    )
    .get(seedAccounts[0].email)

  if (existingOwner) {
    ownerAccount = accounts.identity(existingOwner)
  } else {
    ownerAccount = await accounts.register({
      companyName: 'SmartSales RBAC Test Co',
      name: seedAccounts[0].name,
      email: seedAccounts[0].email,
      password: testPassword,
    })
  }

  const usersByKey = { owner: ownerAccount.user }
  for (const spec of seedAccounts.slice(1)) {
    const existing = db
      .prepare(
        `SELECT u.id, u.name, u.role, c.email
        FROM account_credentials c JOIN users u ON u.id=c.user_id AND u.tenant_id=c.tenant_id
        WHERE c.email=? AND u.tenant_id=?`,
      )
      .get(spec.email, ownerAccount.tenant.id)
    if (existing) {
      usersByKey[spec.key] = existing
    } else {
      const created = await accounts.createUser(ownerAccount.actor, {
        name: spec.name,
        email: spec.email,
        password: testPassword,
        role: spec.role,
      })
      usersByKey[spec.key] = created.user
    }
  }

  teamJobs.assignMemberToLeader(ownerAccount.actor, {
    userId: usersByKey.member1.id,
    leaderId: usersByKey.leader1.id,
  })
  teamJobs.assignMemberToLeader(ownerAccount.actor, {
    userId: usersByKey.member2.id,
    leaderId: usersByKey.leader2.id,
  })

  teamJobs.setUserProductScopes(ownerAccount.actor, usersByKey.leader1.id, {
    categories: ['Điện tử', 'Đồ gia dụng'],
  })
  teamJobs.setUserProductScopes(ownerAccount.actor, usersByKey.leader2.id, {
    categories: ['Mỹ phẩm', 'Thời trang'],
  })
  teamJobs.setUserProductScopes(ownerAccount.actor, usersByKey.member1.id, {
    categories: ['Điện tử'],
  })
  teamJobs.setUserProductScopes(ownerAccount.actor, usersByKey.member2.id, {
    categories: ['Mỹ phẩm'],
  })

  const existingJobs = teamJobs.listJobs(ownerAccount.actor).jobs
  if (existingJobs.length === 0) {
    teamJobs.createJob(ownerAccount.actor, {
      title: 'Kiểm tra bảng giá ngành hàng Điện tử',
      description: 'Cập nhật giá Camera An Ninh AI 4K và Khóa Vân Tay SmartLock Pro.',
      category: 'Điện tử',
      assigneeId: usersByKey.member1.id,
    })
    teamJobs.createJob(ownerAccount.actor, {
      title: 'Đối soát tồn kho ngành hàng Mỹ phẩm',
      description: 'Kiểm kê Serum Vitamin C và Kem Chống Nắng SPF50+.',
      category: 'Mỹ phẩm',
      assigneeId: usersByKey.member2.id,
    })
  }

  console.log('\nSeeded local F0 / F1 / F2 test accounts successfully!')
  console.log(`Database: ${dbPath}`)
  console.log(`Password for all test accounts: ${testPassword}\n`)
  console.table([
    {
      Tier: 'F0 (Admin)',
      Role: 'owner',
      Email: seedAccounts[0].email,
      Scope: 'Toàn bộ 5 ngành hàng',
    },
    {
      Tier: 'F1 (Leader 1)',
      Role: 'manager',
      Email: seedAccounts[1].email,
      Scope: 'Điện tử, Đồ gia dụng -> member1',
    },
    {
      Tier: 'F1 (Leader 2)',
      Role: 'manager',
      Email: seedAccounts[2].email,
      Scope: 'Mỹ phẩm, Thời trang -> member2',
    },
    {
      Tier: 'F2 (Member 1)',
      Role: 'staff',
      Email: seedAccounts[3].email,
      Scope: 'Điện tử (Leader 1)',
    },
    {
      Tier: 'F2 (Member 2)',
      Role: 'staff',
      Email: seedAccounts[4].email,
      Scope: 'Mỹ phẩm (Leader 2)',
    },
  ])
} finally {
  db.close()
}
