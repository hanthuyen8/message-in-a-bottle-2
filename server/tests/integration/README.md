# Service-Level Integration Tests for Random Message Feature

This directory contains comprehensive service-level integration tests for the random message feature that test the business logic directly without HTTP API complexity.

## Overview

The test suite validates the complete functionality of the random message services using real database and Redis connections:

- **RandomMessageService** - Core message retrieval logic
- **BloomFilterService** - Message deduplication tracking  
- **MessagePoolService** - Redis-based message caching
- **Complete flow integration** - End-to-end scenarios
- **Edge cases and performance** - Stress testing and error handling

## Test Architecture

### Service-Level Testing Benefits
✅ **Simpler Setup** - No HTTP server or authentication complexity  
✅ **Direct Testing** - Test business logic without middleware layers  
✅ **Better Debugging** - Easier to isolate and debug service failures  
✅ **Faster Execution** - No HTTP overhead, direct function calls  
✅ **Real Infrastructure** - Uses actual PostgreSQL and Redis connections  

### Test UID Strategy
- **Test UIDs start from 1000** to avoid conflicts with admin user (uid=1)
- **Each test suite uses different ranges** (1000s, 2000s, 3000s, etc.)
- **Automatic cleanup** only affects UIDs >= 1000
- **Data isolation** ensures test independence

## Test Files

### `services/random-message-service.test.ts` - Core Service Tests
Primary service functionality:
- First-time user flow (bloom filter creation)
- User isolation (no own messages)
- Rate limiting enforcement
- Message deduplication
- Pool management
- Content verification
- Performance with moderate datasets

### `services/bloom-filter-service.test.ts` - Bloom Filter Tests
Deduplication system testing:
- Bloom filter creation and persistence
- Message tracking and contains checks
- Database loading and saving
- Multiple user isolation
- Performance with large datasets
- Error handling

### `services/message-pool-service.test.ts` - Pool Management Tests
Redis caching system:
- Pool creation and retrieval
- Rate limiting mechanics
- Random message selection
- Multiple user isolation
- Data integrity and corruption handling
- Performance under load

### `services/complete-flow.test.ts` - Integration Scenarios
End-to-end testing:
- Complete first-time user journey
- Returning user with history
- Message exhaustion scenarios
- Multi-user concurrent access
- System state consistency
- Performance with large datasets

### `services/edge-cases-performance.test.ts` - Stress Testing
Comprehensive edge cases:
- Special content (Unicode, whitespace, large messages)
- Extreme volume scenarios
- Service failure simulation
- Data corruption recovery
- Memory pressure testing
- Performance consistency

## Prerequisites

### Environment Setup
1. **Environment Variables**: Ensure `.env` file contains:
   ```bash
   POSTGRES_CONNECTION_STRING="postgres://user:password@localhost:5432/dbname"
   REDIS_CONNECTION_STRING="redis://@localhost:6379"
   XOR_KEY=42
   ```

2. **Database Setup**: Run schema setup:
   ```bash
   npx tsx sql/setup-database.ts
   ```

3. **Redis Setup**: Ensure Redis server is running and accessible

**NO SERVER REQUIRED** - Tests connect directly to services!

### Dependencies
- `vitest` - Test framework
- `pg` - PostgreSQL client  
- `redis` - Redis client
- `dotenv` - Environment configuration

## Running Tests

### Run All Service Integration Tests
```bash
npm run test:integration
```

### Run Specific Service Tests
```bash
# Core random message service
npx vitest tests/integration/services/random-message-service.test.ts

# Bloom filter service
npx vitest tests/integration/services/bloom-filter-service.test.ts

# Message pool service  
npx vitest tests/integration/services/message-pool-service.test.ts

# Complete flow integration
npx vitest tests/integration/services/complete-flow.test.ts

# Edge cases and performance
npx vitest tests/integration/services/edge-cases-performance.test.ts
```

### Run Tests with Detailed Output
```bash
npx vitest tests/integration/services --reporter=verbose
```

### Run Performance Tests Only
```bash
npx vitest tests/integration/services/edge-cases-performance.test.ts --reporter=verbose
```

## Test Infrastructure

### Helper Classes

#### `ServiceTestSetup` (`helpers/service-test-setup.ts`)
- Service initialization with real connections
- Environment validation
- Test data cleanup (UIDs >= 1000)
- Redis data isolation
- Connection management

#### `TestDataHelper` (`helpers/test-data-helper.ts`)
- Test user creation with controlled UIDs
- Message creation with encryption
- Database state queries
- Bloom filter verification
- Test data generation utilities

### Test Data Management

#### UID Management
```typescript
// Test UIDs start from 1000 to avoid admin conflicts
const TEST_UID_START = 1000;

// Different test suites use different ranges
RandomMessageService: 1000-1999
BloomFilterService: 2000-2999  
MessagePoolService: 3000-3999
CompleteFlow: 4000-4999
EdgeCases: 7000-7999
```

#### Cleanup Strategy
- **Before Each Test**: Clean UIDs >= 1000, create fresh users
- **After Each Test**: Clean Redis pools for isolation
- **After All Tests**: Complete cleanup and connection closure

## Test Scenarios Covered

### ✅ Core Service Logic
- [x] Random message retrieval algorithms
- [x] Bloom filter creation and persistence
- [x] Redis pool management
- [x] Rate limiting mechanics (60-second cooldown)
- [x] User isolation enforcement
- [x] Message deduplication guarantees
- [x] Content encryption/decryption

### ✅ Integration Flows  
- [x] First-time user complete journey
- [x] Returning user with message history
- [x] Pool rebuilding when empty
- [x] Background pool refilling
- [x] Cross-service state consistency
- [x] Multi-user concurrent scenarios

### ✅ Edge Cases
- [x] Special content (Unicode, whitespace, very long/short)
- [x] Empty databases and exhausted message pools
- [x] Redis data corruption recovery
- [x] Service restart simulation
- [x] Extreme volume handling (1000+ messages)
- [x] Memory pressure scenarios

### ✅ Performance
- [x] Large dataset efficiency (sub-second queries)
- [x] Bloom filter growth impact
- [x] Concurrent user scalability
- [x] Memory usage optimization
- [x] Sustained operation performance
- [x] Resource cleanup efficiency

## Expected Test Results

### Performance Expectations
- **Basic queries**: < 1000ms
- **Large dataset queries**: < 2000ms (1000+ messages)
- **Pool operations**: < 500ms
- **Bloom filter operations**: < 100ms
- **Cleanup operations**: < 1000ms

### Success Criteria
- ✅ All service operations complete successfully
- ✅ Zero message duplication across requests
- ✅ Rate limiting enforced correctly
- ✅ User isolation maintained
- ✅ Data consistency across services
- ✅ Performance within acceptable limits
- ✅ Graceful error handling

## Troubleshooting

### Common Issues

**Database Connection Failed**
```
Error: Missing required environment variable: POSTGRES_CONNECTION_STRING
```
Solution: Check `.env` file has correct PostgreSQL connection string

**Redis Connection Failed**  
```
Error: Missing required environment variable: REDIS_CONNECTION_STRING
```
Solution: Ensure Redis server is running and connection string is correct

**Schema Missing**
```
Error: relation "user_bloom_filters" does not exist
```
Solution: Run `npx tsx sql/setup-database.ts` to create schema

**Test Data Conflicts**
```
Error: Cannot delete non-test user (uid=1)
```
Solution: Tests properly isolate to UIDs >= 1000, check test UID usage

### Test Isolation
- ✅ Tests automatically clean up data between runs
- ✅ Each test creates fresh users with unique UIDs  
- ✅ Redis pools are cleared between tests
- ✅ Database cleanup only affects test data (UIDs >= 1000)
- ✅ No interference with production data

### Performance Notes
- 🕐 Performance tests may take 30-60 seconds
- 📊 Large dataset tests create 1000+ messages for realistic scenarios
- 💾 Memory usage tests are primarily for monitoring trends
- 🔄 Stress tests validate system stability under load

## Development

### Adding New Tests
1. **Use existing patterns** from current test files
2. **Follow UID strategy** - use appropriate ranges for test suites  
3. **Include cleanup** in `beforeEach`/`afterEach` hooks
4. **Test both success and failure** scenarios
5. **Document complex scenarios** in test descriptions

### Service Testing Patterns
```typescript
// Standard test setup
beforeAll(async () => {
  const setup = await ServiceTestSetup.initialize();
  services = setup.services;
  testHelper = new TestDataHelper(setup.dbClient, xorKey);
});

// Test user creation with controlled UIDs
const walker = await testHelper.createTestUserWithUid(1001, 'test_walker');
const writer = await testHelper.createTestUserWithUid(1002, 'test_writer');

// Direct service testing
const result = await services.randomMessageService.getRandomMessage(walker.uid);
expect(result.isOk()).toBe(true);
```

### Performance Benchmarking
- 📈 Monitor timing trends over development cycles
- 🎯 Update performance expectations if requirements change
- 📋 Add new performance tests for new features
- 🔍 Use detailed logging for performance analysis

This service-level testing approach provides comprehensive validation of the random message feature while avoiding the complexity of HTTP API testing, resulting in more reliable, faster, and easier-to-debug integration tests.