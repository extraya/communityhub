import { CommunityRole, GlobalRole, PrismaClient, RsvpStatus } from '@prisma/client';
import * as argon2 from 'argon2';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  const passwordHash = await argon2.hash('Password123!');

  const admin = await prisma.user.create({
    data: {
      email: 'admin@communityhub.test',
      passwordHash,
      displayName: 'Ada (Platform Admin)',
      globalRole: GlobalRole.PLATFORM_ADMIN,
    },
  });

  const alice = await prisma.user.create({
    data: { email: 'alice@communityhub.test', passwordHash, displayName: 'Alice Owner' },
  });
  const bob = await prisma.user.create({
    data: { email: 'bob@communityhub.test', passwordHash, displayName: 'Bob Moderator' },
  });
  const carol = await prisma.user.create({
    data: { email: 'carol@communityhub.test', passwordHash, displayName: 'Carol Member' },
  });

  const runningClub = await prisma.community.create({
    data: {
      name: 'Ulaanbaatar Runners',
      slug: 'ulaanbaatar-runners',
      description: 'Weekend running crew covering the city and the steppe trails just outside it.',
      isPrivate: false,
    },
  });

  const bookClub = await prisma.community.create({
    data: {
      name: 'Late Night Book Club',
      slug: 'late-night-book-club',
      description: 'A small, invite-only circle reading one novel a month.',
      isPrivate: true,
    },
  });

  await prisma.membership.createMany({
    data: [
      { userId: alice.id, communityId: runningClub.id, role: CommunityRole.OWNER },
      { userId: bob.id, communityId: runningClub.id, role: CommunityRole.MODERATOR },
      { userId: carol.id, communityId: runningClub.id, role: CommunityRole.MEMBER },
      { userId: alice.id, communityId: bookClub.id, role: CommunityRole.OWNER },
      { userId: carol.id, communityId: bookClub.id, role: CommunityRole.MEMBER },
    ],
  });

  const authorsByIndex = [alice, bob, carol];
  const postData = Array.from({ length: 18 }).map((_, i) => ({
    communityId: runningClub.id,
    authorId: authorsByIndex[i % 3].id,
    title: `Running club update #${i + 1}`,
    body: `Notes from the week: route changes, pace groups, and gear chatter for post #${i + 1}.`,
  }));
  const bookPostData = Array.from({ length: 12 }).map((_, i) => ({
    communityId: bookClub.id,
    authorId: authorsByIndex[i % 2 === 0 ? 0 : 2].id,
    title: `Book club discussion thread #${i + 1}`,
    body: `Chapter notes and questions for discussion #${i + 1}.`,
  }));
  await prisma.post.createMany({ data: [...postData, ...bookPostData] });

  const now = Date.now();
  const morningRun = await prisma.event.create({
    data: {
      communityId: runningClub.id,
      createdById: alice.id,
      title: 'Saturday Morning 10K',
      description: 'Easy pace, meet at the central square.',
      startsAt: new Date(now + 3 * 24 * 60 * 60 * 1000),
      location: 'Sukhbaatar Square',
      capacity: 25,
      goingCount: 1,
    },
  });
  const trailRun = await prisma.event.create({
    data: {
      communityId: runningClub.id,
      createdById: bob.id,
      title: 'Bogd Khan Trail Run',
      description: 'Small group, technical trail, limited spots.',
      startsAt: new Date(now + 10 * 24 * 60 * 60 * 1000),
      location: 'Bogd Khan mountain trailhead',
      capacity: 2,
      goingCount: 1,
    },
  });
  const bookMeetup = await prisma.event.create({
    data: {
      communityId: bookClub.id,
      createdById: alice.id,
      title: 'Monthly Discussion Night',
      description: 'Bring your annotated copy.',
      startsAt: new Date(now - 2 * 24 * 60 * 60 * 1000),
      location: "Alice's living room",
      capacity: 8,
      goingCount: 1,
    },
  });

  await prisma.eventRsvp.createMany({
    data: [
      { eventId: morningRun.id, userId: alice.id, status: RsvpStatus.GOING },
      { eventId: trailRun.id, userId: bob.id, status: RsvpStatus.GOING },
      { eventId: bookMeetup.id, userId: carol.id, status: RsvpStatus.GOING },
    ],
  });

  console.log('Seed complete.');
  console.log('Login with any of: admin@communityhub.test / alice@communityhub.test /');
  console.log('bob@communityhub.test / carol@communityhub.test, password: Password123!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
