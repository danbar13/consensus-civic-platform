import { supabase, isSupabaseConfigured } from './supabase.js';
import { db } from './db.js';

let isSupabaseActive = false;
let initPromise = null;

export async function ensureSupabaseCloud() {
  if (isSupabaseActive) return true;
  if (!initPromise) {
    initPromise = initSupabaseCloud();
  }
  return initPromise;
}

/**
 * Checks if Supabase tables exist and activates cloud persistence
 */
export async function initSupabaseCloud() {
  if (!isSupabaseConfigured || !supabase) {
    console.log('ℹ️ Supabase not configured in .env - using local SQLite database.');
    return false;
  }

  try {
    const { data, error } = await supabase.from('topics').select('id').limit(1);
    if (error) {
      console.warn('⚠️ Supabase reached but tables not yet created (Run supabase_schema.sql in Supabase SQL editor):', error.message);
      isSupabaseActive = false;
      return false;
    }

    isSupabaseActive = true;
    console.log('⚡ Connected to Supabase Cloud Database! Persistent cloud storage active.');
    await seedSupabaseIfEmpty();
    return true;
  } catch (err) {
    console.warn('⚠️ Supabase connection check failed, falling back to local SQLite:', err.message);
    isSupabaseActive = false;
    return false;
  }
}

export function isCloudActive() {
  return isSupabaseActive;
}

/**
 * Seeds initial topics and seed statements into Supabase if empty
 */
async function seedSupabaseIfEmpty() {
  if (!supabase || !isSupabaseActive) return;

  try {
    const { count, error } = await supabase
      .from('topics')
      .select('*', { count: 'exact', head: true });

    if (error || (count !== null && count > 0)) {
      return; // Already has data or count failed
    }

    console.log('🌱 Seeding initial civic consensus topics into Supabase cloud...');

    // Fetch existing seeded data from local SQLite
    const localTopics = db.prepare('SELECT * FROM topics').all();
    for (const t of localTopics) {
      await supabase.from('topics').upsert({
        id: t.id,
        slug: t.slug,
        title: t.title,
        subtitle: t.subtitle,
        organization: t.organization,
        category: t.category,
        groups_json: typeof t.groups_json === 'string' ? JSON.parse(t.groups_json) : t.groups_json,
        created_at: t.created_at,
        closes_at: t.closes_at
      });

      const localStatements = db.prepare('SELECT * FROM statements WHERE topic_id = ?').all(t.id);
      for (const st of localStatements) {
        await supabase.from('statements').upsert({
          id: st.id,
          topic_id: st.topic_id,
          text: st.text,
          author_group: st.author_group,
          is_seed: Boolean(st.is_seed),
          status: st.status,
          created_at: st.created_at
        });
      }

      const localVotes = db.prepare('SELECT * FROM votes WHERE topic_id = ?').all(t.id);
      if (localVotes.length > 0) {
        const votePayloads = localVotes.map(v => ({
          topic_id: v.topic_id,
          statement_id: v.statement_id,
          session_id: v.session_id,
          group_id: v.group_id,
          vote: v.vote,
          created_at: v.created_at
        }));
        await supabase.from('votes').upsert(votePayloads, { onConflict: 'statement_id,session_id' });
      }
    }
    console.log('✅ Supabase cloud database successfully seeded with initial topics & statements!');
  } catch (err) {
    console.warn('Supabase cloud seeding notice:', err.message);
  }
}

// -------------------------------------------------------------
// TOPICS
// -------------------------------------------------------------

export async function cloudGetTopics() {
  if (isSupabaseActive && supabase) {
    try {
      const { data: topics, error } = await supabase
        .from('topics')
        .select('*')
        .order('created_at', { ascending: false });

      if (!error && topics) {
        // Fetch stats in parallel
        const enriched = await Promise.all(
          topics.map(async topic => {
            const groups = typeof topic.groups_json === 'string' ? JSON.parse(topic.groups_json) : topic.groups_json;
            const { count: stCount } = await supabase
              .from('statements')
              .select('*', { count: 'exact', head: true })
              .eq('topic_id', topic.id)
              .eq('status', 'approved');

            const { data: votesData } = await supabase
              .from('votes')
              .select('session_id')
              .eq('topic_id', topic.id);

            const votesList = votesData || [];
            const participants = new Set(votesList.map(v => v.session_id)).size;

            let resolvedType = topic.topic_type;
            let resolvedStartsAt = topic.starts_at;
            try {
              const localRow = db.prepare('SELECT topic_type, starts_at FROM topics WHERE id = ?').get(topic.id);
              if (!resolvedType && localRow?.topic_type) resolvedType = localRow.topic_type;
              if (!resolvedStartsAt && localRow?.starts_at) resolvedStartsAt = localRow.starts_at;
            } catch {}
            if (!resolvedType) {
              resolvedType = 'weekly';
            }

            return {
              ...topic,
              groups,
              topic_type: resolvedType,
              starts_at: resolvedStartsAt || topic.starts_at,
              stats: {
                statementsCount: stCount || 0,
                totalVotes: votesList.length,
                participants
              }
            };
          })
        );
        return enriched;
      }
    } catch (err) {
      console.warn('Supabase getTopics failed, falling back to SQLite:', err.message);
    }
  }

  // Fallback SQLite
  const topics = db.prepare('SELECT * FROM topics ORDER BY created_at DESC').all();
  return topics.map(topic => {
    const groups = JSON.parse(topic.groups_json);
    const stCount = db.prepare('SELECT COUNT(*) as c FROM statements WHERE topic_id = ? AND status = ?')
      .get(topic.id, 'approved').c;
    const votesCount = db.prepare('SELECT COUNT(*) as c FROM votes WHERE topic_id = ?')
      .get(topic.id).c;
    const participantCount = db.prepare('SELECT COUNT(DISTINCT session_id) as c FROM votes WHERE topic_id = ?')
      .get(topic.id).c;

    return {
      ...topic,
      groups,
      stats: {
        statementsCount: stCount,
        totalVotes: votesCount,
        participants: participantCount
      }
    };
  });
}

// In-memory Topic Cache to avoid redundant cloud round-trips during voting
const topicCache = new Map();
const TOPIC_CACHE_TTL = 30 * 1000; // 30 seconds cache

export function invalidateTopicCache(id) {
  if (id) {
    topicCache.delete(id);
  } else {
    topicCache.clear();
  }
}

export async function cloudGetTopic(id) {
  const cached = topicCache.get(id);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  let result = null;
  if (isSupabaseActive && supabase) {
    try {
      const { data, error } = await supabase
        .from('topics')
        .select('*')
        .eq('id', id)
        .single();

      if (!error && data) {
        data.groups = typeof data.groups_json === 'string' ? JSON.parse(data.groups_json) : data.groups_json;
        if (!data.starts_at || !data.topic_type) {
          try {
            const localRow = db.prepare('SELECT starts_at, topic_type FROM topics WHERE id = ?').get(id);
            if (!data.starts_at && localRow?.starts_at) data.starts_at = localRow.starts_at;
            if (!data.topic_type && localRow?.topic_type) data.topic_type = localRow.topic_type;
          } catch {}
        }
        if (!data.topic_type) data.topic_type = 'weekly';
        result = data;
      }
    } catch (err) {
      console.warn('Supabase getTopic failed, falling back to SQLite:', err.message);
    }
  }

  if (!result) {
    const topic = db.prepare('SELECT * FROM topics WHERE id = ?').get(id);
    if (topic) {
      topic.groups = JSON.parse(topic.groups_json);
      result = topic;
    }
  }

  if (result) {
    topicCache.set(id, { data: result, expiresAt: Date.now() + TOPIC_CACHE_TTL });
  }

  return result;
}

export async function cloudCreateTopic(topicData) {
  invalidateTopicCache();
  if (isSupabaseActive && supabase) {
    try {
      const payload = {
        id: topicData.id,
        slug: topicData.id,
        title: topicData.title,
        subtitle: topicData.subtitle || '',
        organization: topicData.organization,
        category: topicData.category || 'municipal',
        groups_json: topicData.groups,
        moderation_mode: topicData.moderation_mode || 'batch_approval',
        created_at: topicData.created_at,
        starts_at: topicData.starts_at || null,
        submissions_close_at: topicData.submissions_close_at || new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
        closes_at: topicData.closes_at || null
      };

      let { data, error } = await supabase
        .from('topics')
        .insert({ ...payload, topic_type: topicData.topic_type || 'weekly' })
        .select()
        .single();

      if (error && error.code === 'PGRST204') {
        delete payload.starts_at;
        const fallbackRes = await supabase.from('topics').insert(payload).select().single();
        data = fallbackRes.data;
        error = fallbackRes.error;
      }

      if (!error && data) {
        data.groups = typeof data.groups_json === 'string' ? JSON.parse(data.groups_json) : data.groups_json;
        data.topic_type = topicData.topic_type || 'weekly';
        try {
          db.prepare(`
            INSERT OR REPLACE INTO topics (id, slug, title, subtitle, organization, category, groups_json, topic_type, moderation_mode, created_at, starts_at, submissions_close_at, closes_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `).run(
            topicData.id, topicData.id, topicData.title, topicData.subtitle || '',
            topicData.organization, topicData.category || 'municipal',
            JSON.stringify(topicData.groups), topicData.topic_type || 'weekly',
            topicData.moderation_mode || 'batch_approval', topicData.created_at,
            topicData.starts_at || null,
            topicData.submissions_close_at || new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
            topicData.closes_at || null
          );
        } catch {}
        return data;
      }
    } catch (err) {
      console.warn('Supabase createTopic failed, falling back to SQLite:', err.message);
    }
  }

  // SQLite fallback
  const insertTopic = db.prepare(`
    INSERT INTO topics (id, slug, title, subtitle, organization, category, groups_json, topic_type, moderation_mode, created_at, starts_at, submissions_close_at, closes_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertTopic.run(
    topicData.id,
    topicData.id,
    topicData.title,
    topicData.subtitle || '',
    topicData.organization,
    topicData.category || 'municipal',
    JSON.stringify(topicData.groups),
    topicData.topic_type || 'weekly',
    topicData.moderation_mode || 'batch_approval',
    topicData.created_at,
    topicData.starts_at || null,
    topicData.submissions_close_at || new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
    topicData.closes_at || null
  );

  const created = db.prepare('SELECT * FROM topics WHERE id = ?').get(topicData.id);
  created.groups = JSON.parse(created.groups_json);
  return created;
}

export async function cloudGetTopicVotesCount(topicId) {
  if (isSupabaseActive && supabase) {
    try {
      const { count, error } = await supabase
        .from('votes')
        .select('*', { count: 'exact', head: true })
        .eq('topic_id', topicId);
      if (!error && count !== null) return count;
    } catch {}
  }
  return db.prepare('SELECT COUNT(*) as c FROM votes WHERE topic_id = ?').get(topicId)?.c || 0;
}

export async function cloudUpdateTopic({ id, title, subtitle, organization, category, groups, topic_type, moderation_mode, submissions_close_at, closes_at, starts_at }) {
  invalidateTopicCache(id);
  if (isSupabaseActive && supabase) {
    try {
      const updateData = {};
      if (title !== undefined) updateData.title = title.trim();
      if (subtitle !== undefined) updateData.subtitle = subtitle.trim();
      if (organization !== undefined) updateData.organization = organization.trim();
      if (category !== undefined) updateData.category = category;
      if (groups !== undefined) updateData.groups_json = groups;
      if (topic_type !== undefined) updateData.topic_type = topic_type;
      if (moderation_mode !== undefined) updateData.moderation_mode = moderation_mode;
      if (starts_at !== undefined) updateData.starts_at = starts_at;
      if (submissions_close_at !== undefined) updateData.submissions_close_at = submissions_close_at;
      if (closes_at !== undefined) updateData.closes_at = closes_at;

      let { data, error } = await supabase
        .from('topics')
        .update(updateData)
        .eq('id', id)
        .select()
        .single();

      if (error && error.code === 'PGRST204') {
        if (updateData.starts_at !== undefined) delete updateData.starts_at;
        if (updateData.topic_type !== undefined) delete updateData.topic_type;
        const fallbackRes = await supabase.from('topics').update(updateData).eq('id', id).select().single();
        data = fallbackRes.data;
        error = fallbackRes.error;
      }

      if (!error && data) {
        data.groups = typeof data.groups_json === 'string' ? JSON.parse(data.groups_json) : data.groups_json;
        if (topic_type !== undefined) data.topic_type = topic_type;
        try {
          db.prepare(`
            UPDATE topics 
            SET title = coalesce(?, title), subtitle = coalesce(?, subtitle), 
                organization = coalesce(?, organization), category = coalesce(?, category), 
                groups_json = coalesce(?, groups_json), topic_type = coalesce(?, topic_type),
                moderation_mode = coalesce(?, moderation_mode),
                starts_at = coalesce(?, starts_at),
                submissions_close_at = coalesce(?, submissions_close_at), closes_at = coalesce(?, closes_at)
            WHERE id = ?
          `).run(
            title !== undefined ? title.trim() : null,
            subtitle !== undefined ? subtitle.trim() : null,
            organization !== undefined ? organization.trim() : null,
            category !== undefined ? category : null,
            groups !== undefined ? JSON.stringify(groups) : null,
            topic_type !== undefined ? topic_type : null,
            moderation_mode !== undefined ? moderation_mode : null,
            starts_at !== undefined ? starts_at : null,
            submissions_close_at !== undefined ? submissions_close_at : null,
            closes_at !== undefined ? closes_at : null,
            id
          );
        } catch {}
        return data;
      }
    } catch (err) {
      console.warn('Supabase updateTopic failed, falling back to SQLite:', err.message);
    }
  }

  // SQLite fallback
  const topic = db.prepare('SELECT * FROM topics WHERE id = ?').get(id);
  if (!topic) return null;

  const newTitle = title !== undefined ? title.trim() : topic.title;
  const newSubtitle = subtitle !== undefined ? subtitle.trim() : topic.subtitle;
  const newOrg = organization !== undefined ? organization.trim() : topic.organization;
  const newCategory = category !== undefined ? category : topic.category;
  const newGroupsJson = groups !== undefined ? JSON.stringify(groups) : topic.groups_json;
  const newTopicType = topic_type !== undefined ? topic_type : (topic.topic_type || 'weekly');
  const newModerationMode = moderation_mode !== undefined ? moderation_mode : (topic.moderation_mode || 'batch_approval');
  const newStartsAt = starts_at !== undefined ? starts_at : topic.starts_at;
  const newSubmissionsClose = submissions_close_at !== undefined ? submissions_close_at : topic.submissions_close_at;
  const newClosesAt = closes_at !== undefined ? closes_at : topic.closes_at;

  db.prepare(`
    UPDATE topics 
    SET title = ?, subtitle = ?, organization = ?, category = ?, groups_json = ?, topic_type = ?, moderation_mode = ?, starts_at = ?, submissions_close_at = ?, closes_at = ?
    WHERE id = ?
  `).run(newTitle, newSubtitle, newOrg, newCategory, newGroupsJson, newTopicType, newModerationMode, newStartsAt, newSubmissionsClose, newClosesAt, id);

  const updated = db.prepare('SELECT * FROM topics WHERE id = ?').get(id);
  updated.groups = JSON.parse(updated.groups_json);
  return updated;
}

export async function cloudDeleteTopic(topicId) {
  invalidateTopicCache(topicId);
  if (isSupabaseActive && supabase) {
    try {
      await supabase.from('votes').delete().eq('topic_id', topicId);
      await supabase.from('statements').delete().eq('topic_id', topicId);
      const { error } = await supabase.from('topics').delete().eq('id', topicId);
      if (!error) {
        try {
          db.prepare('DELETE FROM votes WHERE topic_id = ?').run(topicId);
          db.prepare('DELETE FROM statements WHERE topic_id = ?').run(topicId);
          db.prepare('DELETE FROM topics WHERE id = ?').run(topicId);
        } catch {}
        return true;
      }
    } catch (err) {
      console.warn('Supabase deleteTopic failed, falling back to SQLite:', err.message);
    }
  }

  db.prepare('DELETE FROM votes WHERE topic_id = ?').run(topicId);
  db.prepare('DELETE FROM statements WHERE topic_id = ?').run(topicId);
  db.prepare('DELETE FROM topics WHERE id = ?').run(topicId);
  return true;
}

// -------------------------------------------------------------
// STATEMENTS
// -------------------------------------------------------------

let lastAutoPublishCheck = 0;
function runBackgroundAutoPublishCheck(nowIso) {
  const now = Date.now();
  if (now - lastAutoPublishCheck < 60000) return;
  lastAutoPublishCheck = now;

  try {
    db.prepare(`
      UPDATE statements 
      SET status = 'approved' 
      WHERE (status = 'scheduled_auto' OR status = 'pending') 
        AND auto_publish_at IS NOT NULL 
        AND auto_publish_at <= ?
    `).run(nowIso);
  } catch {}

  if (isSupabaseActive && supabase) {
    supabase
      .from('statements')
      .update({ status: 'approved' })
      .in('status', ['scheduled_auto', 'pending'])
      .not('auto_publish_at', 'is', null)
      .lte('auto_publish_at', nowIso)
      .then(() => {})
      .catch(() => {});
  }
}

export async function cloudGetStatements(topicId, status) {
  const nowIso = new Date().toISOString();
  runBackgroundAutoPublishCheck(nowIso);

  if (isSupabaseActive && supabase) {
    try {
      let query = supabase.from('statements').select('*').eq('topic_id', topicId);
      if (status && status !== 'all') {
        if (status === 'pending_approval' || status === 'pending') {
          query = query.in('status', ['pending', 'pending_approval']);
        } else if (status === 'scheduled_auto') {
          query = query.in('status', ['scheduled_auto', 'pending']).not('auto_publish_at', 'is', null);
        } else {
          query = query.eq('status', status);
        }
      }
      query = query.order('id', { ascending: true });
      const { data, error } = await query;
      if (!error && data) {
        return data.map(st => {
          let mappedStatus = st.status;
          if (st.status === 'pending') {
            mappedStatus = st.auto_publish_at ? 'scheduled_auto' : 'pending_approval';
          }
          return {
            ...st,
            status: mappedStatus,
            is_anchor: Boolean(st.is_anchor || st.is_seed)
          };
        });
      }
    } catch (err) {
      console.warn('Supabase getStatements failed, falling back to SQLite:', err.message);
    }
  }

  // SQLite check for auto-publish promotion
  try {
    db.prepare(`
      UPDATE statements 
      SET status = 'approved' 
      WHERE status = 'scheduled_auto' AND auto_publish_at IS NOT NULL AND auto_publish_at <= ?
    `).run(nowIso);
  } catch {}

  let query = 'SELECT * FROM statements WHERE topic_id = ?';
  const params = [topicId];
  if (status && status !== 'all') {
    if (status === 'pending_approval') {
      query += " AND (status = 'pending_approval' OR status = 'pending')";
    } else {
      query += ' AND status = ?';
      params.push(status);
    }
  }
  query += ' ORDER BY id ASC';
  const rows = db.prepare(query).all(...params);
  return rows.map(st => ({
    ...st,
    status: (st.status === 'pending') ? (st.auto_publish_at ? 'scheduled_auto' : 'pending_approval') : st.status,
    is_anchor: Boolean(st.is_anchor || st.is_seed)
  }));
}

export async function cloudCountUserSubmissions(topicId, sessionId, deviceFingerprint) {
  let count = 0;
  if (isSupabaseActive && supabase) {
    try {
      let query = supabase
        .from('statements')
        .select('*', { count: 'exact', head: true })
        .eq('topic_id', topicId);
      
      if (sessionId && deviceFingerprint) {
        query = query.or(`session_id.eq.${sessionId},device_fingerprint.eq.${deviceFingerprint}`);
      } else if (sessionId) {
        query = query.eq('session_id', sessionId);
      } else if (deviceFingerprint) {
        query = query.eq('device_fingerprint', deviceFingerprint);
      }

      const { count: c, error } = await query;
      if (!error && c !== null) {
        try {
          const row = db.prepare(`
            SELECT COUNT(*) as c FROM statements 
            WHERE topic_id = ? AND (
              (session_id IS NOT NULL AND session_id = ?) OR 
              (device_fingerprint IS NOT NULL AND device_fingerprint = ?)
            )
          `).get(topicId, sessionId || '', deviceFingerprint || '');
          return Math.max(c, row?.c || 0);
        } catch {
          return c;
        }
      }
    } catch {}
  }

  // SQLite fallback
  try {
    const row = db.prepare(`
      SELECT COUNT(*) as c FROM statements 
      WHERE topic_id = ? AND (
        (session_id IS NOT NULL AND session_id = ?) OR 
        (device_fingerprint IS NOT NULL AND device_fingerprint = ?)
      )
    `).get(topicId, sessionId || '', deviceFingerprint || '');
    return row?.c || 0;
  } catch {
    return 0;
  }
}

export async function cloudCreateStatement(stData) {
  if (isSupabaseActive && supabase) {
    try {
      // Find current max id in Supabase to guarantee uniqueness and avoid sequence conflicts
      let nextId = stData.id;
      if (!nextId) {
        const { data: maxRow } = await supabase
          .from('statements')
          .select('id')
          .order('id', { ascending: false })
          .limit(1)
          .single();
        nextId = (maxRow?.id || 0) + 1;
      }

      // Map status for Supabase constraint (CHECK (status IN ('approved', 'pending', 'rejected')))
      const supabaseStatus = (stData.status === 'pending_approval' || stData.status === 'scheduled_auto')
        ? 'pending'
        : (stData.status || 'approved');

      const insertPayload = {
        id: nextId,
        topic_id: stData.topic_id,
        text: stData.text,
        author_group: stData.author_group || 'general',
        is_seed: Boolean(stData.is_seed),
        status: supabaseStatus,
        auto_publish_at: stData.auto_publish_at || null,
        session_id: stData.session_id || null,
        device_fingerprint: stData.device_fingerprint || null,
        created_at: stData.created_at || new Date().toISOString()
      };

      const { data, error } = await supabase
        .from('statements')
        .insert(insertPayload)
        .select()
        .single();

      if (!error && data) {
        const resultData = {
          ...data,
          status: stData.status || data.status,
          is_anchor: Boolean(data.is_anchor || data.is_seed)
        };
        // Also cache to local SQLite
        try {
          db.prepare(`
            INSERT OR REPLACE INTO statements (id, topic_id, text, author_group, is_seed, status, auto_publish_at, session_id, device_fingerprint, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `).run(
            resultData.id, resultData.topic_id, resultData.text, resultData.author_group, 
            resultData.is_seed ? 1 : 0, resultData.status, resultData.auto_publish_at || null,
            resultData.session_id || null, resultData.device_fingerprint || null, resultData.created_at
          );
        } catch {}
        return resultData;
      }
      if (error) {
        console.warn('Supabase createStatement error:', error.message || error);
      }
    } catch (err) {
      console.warn('Supabase createStatement failed, falling back to SQLite:', err.message);
    }
  }

  const insert = db.prepare(`
    INSERT INTO statements (topic_id, text, author_group, is_seed, status, auto_publish_at, session_id, device_fingerprint, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const result = insert.run(
    stData.topic_id,
    stData.text,
    stData.author_group || 'general',
    stData.is_seed ? 1 : 0,
    stData.status || 'approved',
    stData.auto_publish_at || null,
    stData.session_id || null,
    stData.device_fingerprint || null,
    stData.created_at
  );
  return db.prepare('SELECT * FROM statements WHERE id = ?').get(result.lastInsertRowid);
}

export async function cloudUpdateStatement({ id, status, text }) {
  const numId = Number(id);
  if (isSupabaseActive && supabase) {
    try {
      const updateData = {};
      if (status !== undefined) {
        updateData.status = (status === 'pending_approval' || status === 'scheduled_auto') ? 'pending' : status;
      }
      if (text !== undefined) updateData.text = text.trim();

      const { data, error } = await supabase
        .from('statements')
        .update(updateData)
        .eq('id', numId)
        .select()
        .single();

      if (!error && data) {
        const resultData = {
          ...data,
          status: status !== undefined ? status : data.status,
          is_anchor: Boolean(data.is_anchor || data.is_seed)
        };
        try {
          db.prepare('UPDATE statements SET status = coalesce(?, status), text = coalesce(?, text) WHERE id = ?')
            .run(resultData.status, text !== undefined ? text.trim() : null, numId);
        } catch {}
        return resultData;
      }
    } catch (err) {
      console.warn('Supabase updateStatement failed, falling back to SQLite:', err.message);
    }
  }

  // SQLite fallback
  const st = db.prepare('SELECT * FROM statements WHERE id = ?').get(numId);
  if (!st) return null;

  const newStatus = status !== undefined ? status : st.status;
  const newText = text !== undefined ? text.trim() : st.text;

  db.prepare('UPDATE statements SET status = ?, text = ? WHERE id = ?')
    .run(newStatus, newText, numId);

  return db.prepare('SELECT * FROM statements WHERE id = ?').get(numId);
}

export async function cloudDeleteStatement(id) {
  const numId = Number(id);
  if (isSupabaseActive && supabase) {
    try {
      await supabase.from('votes').delete().eq('statement_id', numId);
      const { error } = await supabase.from('statements').delete().eq('id', numId);
      if (!error) {
        try {
          db.prepare('DELETE FROM votes WHERE statement_id = ?').run(numId);
          db.prepare('DELETE FROM statements WHERE id = ?').run(numId);
        } catch {}
        return true;
      }
    } catch (err) {
      console.warn('Supabase deleteStatement failed, falling back to SQLite:', err.message);
    }
  }

  db.prepare('DELETE FROM votes WHERE statement_id = ?').run(numId);
  db.prepare('DELETE FROM statements WHERE id = ?').run(numId);
  return true;
}

// -------------------------------------------------------------
// VOTES
// -------------------------------------------------------------

export async function cloudRecordVote({ topic_id, statement_id, session_id, group_id, vote, device_fingerprint }) {
  const now = new Date().toISOString();

  // Sector Locking Check: Fetch user's previous votes in this topic
  let lockedGroup = group_id || 'residents';
  try {
    const existingVote = db.prepare(`
      SELECT group_id FROM votes 
      WHERE topic_id = ? AND (session_id = ? OR (device_fingerprint IS NOT NULL AND device_fingerprint = ?))
      LIMIT 1
    `).get(topic_id, session_id, device_fingerprint || '');
    if (existingVote?.group_id) {
      lockedGroup = existingVote.group_id;
    }
  } catch {}

  // 1. Immediately write to local SQLite for instant zero-latency caching & robustness
  try {
    const upsertSql = db.prepare(`
      INSERT INTO votes (topic_id, statement_id, session_id, group_id, vote, device_fingerprint, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(statement_id, session_id) DO UPDATE SET
        vote = excluded.vote,
        group_id = excluded.group_id,
        device_fingerprint = coalesce(excluded.device_fingerprint, votes.device_fingerprint),
        created_at = excluded.created_at
    `);
    upsertSql.run(topic_id, statement_id, session_id, lockedGroup, vote, device_fingerprint || null, now);
  } catch (sqlErr) {
    console.warn('SQLite vote write notice:', sqlErr.message);
  }

  // 2. Synchronize to Supabase Cloud in a single fast upsert (no redundant second query)
  if (isSupabaseActive && supabase) {
    try {
      await supabase.from('votes').upsert({
        topic_id,
        statement_id,
        session_id,
        group_id: lockedGroup,
        vote,
        device_fingerprint: device_fingerprint || null,
        created_at: now
      }, { onConflict: 'statement_id,session_id' });
    } catch (err) {
      console.warn('Supabase recordVote notice:', err.message);
    }
  }

  // 3. Fast micro-insight calculation directly from local DB (<1ms)
  const totalVotes = db.prepare('SELECT vote FROM votes WHERE statement_id = ?').all(statement_id);
  const agrees = totalVotes.filter(v => v.vote === 1).length;
  const decisive = totalVotes.filter(v => v.vote === 1 || v.vote === -1).length;
  const supportPercent = decisive > 0 ? Math.round((agrees / decisive) * 100) : 0;

  return {
    success: true,
    statementId: statement_id,
    vote,
    microInsight: {
      totalVotes: totalVotes.length,
      supportPercent,
      text: decisive > 0
        ? `${supportPercent}% מהמצביעים עד כה הסכימו עם היגד זה`
        : 'אתה המצביע הראשון על היגד זה!'
    }
  };
}

export async function cloudGetVotesForTopic(topicId) {
  if (isSupabaseActive && supabase) {
    try {
      const { data, error } = await supabase
        .from('votes')
        .select('*')
        .eq('topic_id', topicId);

      if (!error && data) return data;
    } catch (err) {
      console.warn('Supabase getVotes failed, falling back to SQLite:', err.message);
    }
  }

  return db.prepare('SELECT * FROM votes WHERE topic_id = ?').all(topicId);
}

export async function cloudGetUserVotes(topicId, sessionId) {
  if (isSupabaseActive && supabase) {
    try {
      const { data, error } = await supabase
        .from('votes')
        .select('statement_id, vote, group_id')
        .eq('topic_id', topicId)
        .eq('session_id', sessionId);

      if (!error && data) {
        const voteMap = {};
        for (const v of data) {
          voteMap[v.statement_id] = { vote: v.vote, group_id: v.group_id };
        }
        return voteMap;
      }
    } catch (err) {
      console.warn('Supabase getUserVotes failed, falling back to SQLite:', err.message);
    }
  }

  const votes = db.prepare(`
    SELECT statement_id, vote, group_id FROM votes
    WHERE topic_id = ? AND session_id = ?
  `).all(topicId, sessionId);

  const voteMap = {};
  for (const v of votes) {
    voteMap[v.statement_id] = { vote: v.vote, group_id: v.group_id };
  }
  return voteMap;
}

export async function cloudDeleteSessionVotes({ topic_id, session_id, device_fingerprint }) {
  let deletedCount = 0;

  // 1. Delete from local SQLite
  try {
    if (topic_id) {
      const res = db.prepare(`
        DELETE FROM votes
        WHERE topic_id = ? AND (session_id = ? OR (? != '' AND device_fingerprint = ?))
      `).run(topic_id, session_id || '', device_fingerprint || '', device_fingerprint || '');
      deletedCount = Math.max(deletedCount, res?.changes || 0);
    } else {
      const res = db.prepare(`
        DELETE FROM votes
        WHERE session_id = ? OR (? != '' AND device_fingerprint = ?)
      `).run(session_id || '', device_fingerprint || '', device_fingerprint || '');
      deletedCount = Math.max(deletedCount, res?.changes || 0);
    }
  } catch (err) {
    console.warn('SQLite deleteSessionVotes notice:', err.message);
  }

  // 2. Delete from Supabase Cloud
  if (isSupabaseActive && supabase) {
    try {
      if (session_id) {
        let q = supabase.from('votes').delete().eq('session_id', session_id);
        if (topic_id) q = q.eq('topic_id', topic_id);
        await q;
      }
      if (device_fingerprint) {
        let q2 = supabase.from('votes').delete().eq('device_fingerprint', device_fingerprint);
        if (topic_id) q2 = q2.eq('topic_id', topic_id);
        await q2;
      }
    } catch (err) {
      console.warn('Supabase deleteSessionVotes notice:', err.message);
    }
  }

  return { success: true, deletedCount };
}
