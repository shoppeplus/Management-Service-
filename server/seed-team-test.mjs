import { openDatabase } from './database.mjs'
import { createAccounts } from './modules/accounts/service.mjs'
import { createTeamJobs } from './modules/team-jobs/service.mjs'

import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { z } from 'zod'

const config = z
  .object({
    NODE_ENV: z.literal('test'),
    DATABASE_URL: z.undefined().optional(),
    INVENTORY_DB_PATH: z.undefined().optional(),
    SEED_TEST_PASSWORD: z.string().min(16).max(128),
  })
  .safeParse(process.env)
if (!config.success)
  throw new Error(
    'Seed requires NODE_ENV=test, a private SEED_TEST_PASSWORD (16–128 characters) and no configured database.',
  )
const testPassword = config.data.SEED_TEST_PASSWORD
const dbPath = join(mkdtempSync(join(tmpdir(), 'smartsales-team-')), 'team.db')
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

  const ownerAccount = await accounts.register({
    companyName: 'SmartSales RBAC Test Co',
    name: seedAccounts[0].name,
    email: seedAccounts[0].email,
    password: testPassword,
  })
  const usersByKey = { owner: ownerAccount.user }
  for (const spec of seedAccounts.slice(1)) {
    const created = await accounts.createUser(ownerAccount.actor, {
      name: spec.name,
      email: spec.email,
      password: testPassword,
      role: spec.role,
    })
    usersByKey[spec.key] = created.user
  }

  await teamJobs.assignMemberToLeader(ownerAccount.actor, {
    userId: usersByKey.member1.id,
    leaderId: usersByKey.leader1.id,
  })
  await teamJobs.assignMemberToLeader(ownerAccount.actor, {
    userId: usersByKey.member2.id,
    leaderId: usersByKey.leader2.id,
  })

  await teamJobs.setUserProductScopes(ownerAccount.actor, usersByKey.leader1.id, {
    categories: ['Điện tử', 'Đồ gia dụng'],
  })
  await teamJobs.setUserProductScopes(ownerAccount.actor, usersByKey.leader2.id, {
    categories: ['Mỹ phẩm', 'Thời trang'],
  })
  await teamJobs.setUserProductScopes(ownerAccount.actor, usersByKey.member1.id, {
    categories: ['Điện tử'],
  })
  await teamJobs.setUserProductScopes(ownerAccount.actor, usersByKey.member2.id, {
    categories: ['Mỹ phẩm'],
  })

  const existingJobs = (await teamJobs.listJobs(ownerAccount.actor)).jobs
  if (existingJobs.length === 0) {
    await teamJobs.createJob(ownerAccount.actor, {
      title: 'Kiểm tra bảng giá ngành hàng Điện tử',
      description: 'Cập nhật giá Camera An Ninh AI 4K và Khóa Vân Tay SmartLock Pro.',
      category: 'Điện tử',
      assigneeId: usersByKey.member1.id,
    })
    await teamJobs.createJob(ownerAccount.actor, {
      title: 'Đối soát tồn kho ngành hàng Mỹ phẩm',
      description: 'Kiểm kê Serum Vitamin C và Kem Chống Nắng SPF50+.',
      category: 'Mỹ phẩm',
      assigneeId: usersByKey.member2.id,
    })
  }

  console.log('\nSeeded local F0 / F1 / F2 test accounts successfully!')
  console.log(`Database: ${dbPath}`)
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
