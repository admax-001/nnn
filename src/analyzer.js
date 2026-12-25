'use strict';

(() => {
  const TYPE_LABELS = {
    auto: '自动识别',
    video: '视频',
    joke: '段子',
    article: '文章',
    image: '图片',
  };

  const MODE_LABELS = {
    url: '链接分析',
    video: '本地视频',
    image: '图片核验',
    text: '文本段子',
  };

  const TRACK_META = {
    official: { label: '官方政策', desc: '通报文件、法规标准与正式回应' },
    commercial: { label: '商业逐利', desc: '平台算法、营销引流与利益动机' },
    public: { label: '民生公正', desc: '普通人切身利益、代价与公平性' },
    rumor: { label: '小道推断', desc: '未证实传言与补充推断 · 仅供参考' },
  };

  // Curated archival sample cases — always explicitly labeled as "示例归档" in the UI
  const SAMPLE_CASES = [
    {
      id: 'sample-video-cut',
      sourceLabel: '示例归档 · 短视频核查示范',
      sourceUrl: '',
      createdAt: '示例归档',
      result: {
        title: '“15 秒冲突剪辑视频”：截取片段是否掩盖了前因后果？',
        contentType: 'video',
        summary: '该归档案例示范一段仅保留争执高潮的 15 秒短视频在二次搬运中如何演变为“单方施暴”叙事。在缺少完整监控、执法记录与双方原始表述前，不宜仅凭情绪剪辑下结论。',
        coreClaim: '视频标题暗示“一方无缘无故当街辱骂并推搡另一方，且现场无人管”。',
        overallVerdict: '存在断章风险 · 需补全完整视频',
        authenticity: {
          score: 56,
          verdict: '画面片段大概率实拍，但剪辑不完整',
          rationale: '音频与环境光影未见明显合成痕迹，但开场直接切入争吵中段，删除了起因与后续处理画面，无法确认完整事实。',
        },
        timeliness: {
          score: 48,
          verdict: '具体拍摄日期不明，存在旧视频翻炒可能',
          eventDate: '时间不详（页面无原始水印与时间戳）',
          rationale: '二次搬运账号未注明事发城市与日期，衣着季节特征与转发节点未必一致。',
        },
        accuracy: {
          score: 38,
          verdict: '标题定性远超画面可证明范围',
          rationale: '画面仅呈现约 15 秒口角与推搡动作，却被配文定性为“恶意寻衅”“全员冷漠”。',
        },
        trafficAudit: {
          outOfContext: {
            level: '高',
            note: '刻意删去前 2 分钟起因与后段安抚/调解过程，使观众天然站队先发情绪的一方。',
          },
          distortion: {
            level: '中',
            note: '字幕对模糊背景音做了主观意译，将未听清的句子改写为更具挑衅性的表述。',
          },
          polarization: {
            level: '高',
            note: '标题与置顶评论使用群体标签制造对立，诱导评论区围绕性别、地域或职业展开骂战。',
          },
          originalIntentNote: '核查短视频时，应先问“剪掉了什么”而非“画面多气人”。保留未知，比抢先站队更接近真相。',
        },
        timeline: [
          {
            date: 'T - 10 分钟',
            stage: '起因阶段（缺失）',
            track: 'public',
            headline: '双方发生最初口角，但原始前段未随视频上传',
            detail: '受波及的普通路人与当事人经历了完整接触过程，仅凭裁切片段会误判冲突责任归属与现场成本。',
            confidence: '中',
            sourceHint: '待核查：原始拍摄者完整母带或周边公共视频',
          },
          {
            date: 'T + 0 小时',
            stage: '搬运放大',
            track: 'commercial',
            headline: '多个营销剪辑号截取最激烈 15 秒，配上煽动字幕',
            detail: '完播率与评论区争吵热度直接抬高推荐权重，二次配音与情绪标签成为流量变现常见手段。',
            confidence: '高',
            sourceHint: '典型传播路径：跨平台搬运号水印与同质化文案',
          },
          {
            date: 'T + 18 小时',
            stage: '等待回应',
            track: 'official',
            headline: '尚无属地主管部门正式通报前，不应轻信网传定性',
            detail: '涉及治安或民事纠纷时，应以属地警方或相关机构公开的情况通报作为事实确认节点。',
            confidence: '高',
            sourceHint: '待核查：属地政务号与官方警情通报渠道',
          },
          {
            date: 'T + 20 小时',
            stage: '补充推断',
            track: 'rumor',
            headline: '评论区流传“当事人有内部关系压热度”的说法',
            detail: '此类推断通常伴随通报时间差出现，目前没有任何可验证证据，仅作为舆情观察记录，切勿当作事实传播。',
            confidence: '未证实',
            sourceHint: '来源：匿名评论猜测，无原始凭证',
          },
        ],
        missingContext: [
          '冲突发生前至少 2 分钟的完整原始录像及环境声音',
          '事件发生的准确城市、具体场所与年月日时间点',
          '当事双方的独立陈述以及现场目击者的完整证言',
          '后续调解、报警或医疗处置的正式记录',
        ],
        verificationSteps: [
          '抽取视频关键帧进行反向图片检索，排查是否为多年前旧视频重剪。',
          '对比首发账号与后续搬运账号的字幕、水印和剪辑时长差异。',
          '检索属地公安或官方媒体是否已发布正式警情通报。',
        ],
        cautionNotice: '本报告为“示例归档”演示案例，用于展示三+一时间轴与断章取义核查结构，不指向任何真实在发生事件。',
      },
    },
    {
      id: 'sample-joke-rumor',
      sourceLabel: '示例归档 · 网络段子与旧闻核查',
      sourceUrl: '',
      createdAt: '示例归档',
      result: {
        title: '“下月起全面取消某项补贴”的群聊段子：政策口径与真实边界',
        contentType: 'joke',
        summary: '该归档案例拆解一则混合了“真实文件名称 + 夸张口吻 + 虚构生效时间”的社交群段子。段子往往用半真半假的语气降低读者戒心，并在恐慌转发中产生真实误导。',
        coreClaim: '称“有关部门已下发通知，下月起所有人某项补贴一律归零”。',
        overallVerdict: '疑似旧闻嫁接段子 · 关键表述失真',
        authenticity: {
          score: 31,
          verdict: '核心断言缺少正式出处，结构符合拼贴谣言特征',
          rationale: '将局部试点调整或往年征求意见稿的只言片语改写为“全国一刀切”，且未附文号或官方链接。',
        },
        timeliness: {
          score: 26,
          verdict: '疑似往年旧条款被改写为“下月执行”',
          eventDate: '历史政策节点被篡改为“下月起”',
          rationale: '“下月起”“紧急通知”是典型无时间戳模板，可在不同年份循环传播。',
        },
        accuracy: {
          score: 29,
          verdict: '混淆“适用范围调整”与“全面取消”',
          rationale: '把特定条件群体或过渡期细则简化为“所有人一律取消”，导致核心事实失真。',
        },
        trafficAudit: {
          outOfContext: {
            level: '高',
            note: '抽掉了政策条款中的前提条件、地区范围与过渡期安排。',
          },
          distortion: {
            level: '高',
            note: '用段子和感叹句把严谨的资格核验表述夸张为“全面停发”。',
          },
          polarization: {
            level: '中',
            note: '通过“先知者提醒”与焦虑语气，制造公众对制度与基层窗口的不信任。',
          },
          originalIntentNote: '面对“紧急通知”“马上取消”类消息，先查文号和官方网站域名，比在群聊里转发更能保护自己和家人。',
        },
        timeline: [
          {
            date: '往年节点',
            stage: '规则修订',
            track: 'official',
            headline: '主管部门曾就局部资格复核或差异化标准发布说明',
            detail: '真实政策通常具备明确发文机关、文号、适用对象、过渡期及咨询电话，很少以聊天截图或段子形式首次发布。',
            confidence: '高',
            sourceHint: '核查入口：国家及地方政府门户网站政策文件库',
          },
          {
            date: '传播初期',
            stage: '改写扩散',
            track: 'commercial',
            headline: '部分代办咨询与引流账号借焦虑情绪收割私信流量',
            detail: '把复杂政策改写成吓人段子后，评论区常出现“私信教你规避”“付费代办”的引流话术。',
            confidence: '中',
            sourceHint: '关注点：是否同步引导添加微信、进群或付费课程',
          },
          {
            date: '发酵阶段',
            stage: '民生关切',
            track: 'public',
            headline: '普通家庭担心日常开支受影响，反复向社区与窗口询问',
            detail: '失真段子会真实增加老年人与低收入家庭的心理负担，同时挤占基层公共服务的正常咨询资源。',
            confidence: '高',
            sourceHint: '现实影响：家庭预算误判与公共窗口咨询拥堵',
          },
          {
            date: '发酵同期',
            stage: '补充推断',
            track: 'rumor',
            headline: '有传言称“这是为后续更大范围收费做铺垫”',
            detail: '属于对政策意图的未经证实猜想，缺乏公开文件或预算报告支持，仅作为伴随舆论记录。',
            confidence: '未证实',
            sourceHint: '来源：社交群主观推测，无可查证依据',
          },
        ],
        missingContext: [
          '正式文件全称、发文字号与发文日期',
          '政策覆盖的具体省市、人群范围与例外条款',
          '原有待遇的过渡期安排与官方咨询渠道',
        ],
        verificationSteps: [
          '直接复制关键词至 `.gov.cn` 官方站内检索，而非仅搜社交平台短视频。',
          '留意信息是否缺少具体年份、地点、发文机关与可点击的原文链接。',
          '拨打当地 12345 或对应业务窗口公开电话核实个人适用资格。',
        ],
        cautionNotice: '本报告为“示例归档”演示案例，用于展示网络段子如何嫁接政策信息及“三+一”核查方法。',
      },
    },
    {
      id: 'sample-article-promo',
      sourceLabel: '示例归档 · 商业软文与文章核查',
      sourceUrl: '',
      createdAt: '示例归档',
      result: {
        title: '“权威报告揭秘”长文：客观科普还是包装后的商业软文？',
        contentType: 'article',
        summary: '该归档案例分析一篇前半段引用真实行业统计、后半段悄悄切换为单一方案推荐的长文章。识别“真数据 + 假归因 + 软植入”是阅读网络长文的关键。',
        coreClaim: '文章称“传统方式已彻底失效，唯有文中提到的某新方案能解决问题”。',
        overallVerdict: '部分数据属实 · 结论存在商业偏向',
        authenticity: {
          score: 64,
          verdict: '开头统计数据可溯源，后半段结论缺独立验证',
          rationale: '文章前段引用了公开调研的比例，但在论证特定方案效果时，仅使用匿名个案与对比夸张修辞。',
        },
        timeliness: {
          score: 70,
          verdict: '引用数据较新，但偷换了统计口径与年份',
          eventDate: '数据年份与当下结论之间存在跨度',
          rationale: '将局部年度问卷样本外推为“全民当前普遍结论”，未注明样本量与采样地区。',
        },
        accuracy: {
          score: 46,
          verdict: '存在明显利益相关省略与以偏概全',
          rationale: '正文未披露文章发布方与文中被推荐服务之间的合作或投放关系。',
        },
        trafficAudit: {
          outOfContext: {
            level: '中',
            note: '仅挑选行业调研中对自身叙事有利的单一指标，省略前提条件与误差说明。',
          },
          distortion: {
            level: '高',
            note: '将“相关性观察”包装为“因果必然”，并用极端对比放大普通方案的风险。',
          },
          polarization: {
            level: '低',
            note: '未显著挑动群体对立，但利用“被淘汰焦虑”促使读者匆忙决策。',
          },
          originalIntentNote: '真正有价值的科普会主动交代适用边界与利益关系；凡是急着制造焦虑并只给唯一答案的文本，都值得多查一步。',
        },
        timeline: [
          {
            date: '公开报告期',
            stage: '规则与基准',
            track: 'official',
            headline: '行业机构或监管部门发布了带样本说明的常规提示',
            detail: '合规发布通常要求区分广告与科普，并标注数据来源、统计周期与风险提示。',
            confidence: '高',
            sourceHint: '核查方式：回溯原文引用的报告PDF及采样说明',
          },
          {
            date: '投放传播期',
            stage: '商业转化',
            track: 'commercial',
            headline: '投放稿件以“深度复盘”名义铺量分发并嵌入转化入口',
            detail: '商业逐利本身并非原罪，但隐瞒利益关联、用权威外壳制造焦虑会损害知情选择权。',
            confidence: '高',
            sourceHint: '识别信号：末尾链接、优惠码、同模板多号同步分发',
          },
          {
            date: '决策使用期',
            stage: '民生权益',
            track: 'public',
            headline: '消费者按文中所称方案支出成本，维权与退费门槛高',
            detail: '普通读者在信息不对称下容易承担不必要的经济成本，需要透明、可对比的第三方评测信息。',
            confidence: '中',
            sourceHint: '现实考量：对比真实总成本、适用人群与退改规则',
          },
          {
            date: '讨论期间',
            stage: '补充推断',
            track: 'rumor',
            headline: '圈内传闻称“该品类近期统一上调了投放预算”',
            detail: '属于行业观察者的口头估计，没有财报或合同佐证，仅作背景参考。',
            confidence: '未证实',
            sourceHint: '来源：行业社群匿名发言',
          },
        ],
        missingContext: [
          '文章作者及发布主体与被推荐产品之间的利益关系声明',
          '被引用调研报告的完整样本规模、采样地域与时间范围',
          '独立第三方对比评测与失败/不适用案例说明',
        ],
        verificationSteps: [
          '反向检索文中的统计百分比，核对原始报告的完整段落与限定词。',
          '拉到文末及评论区，观察是否有统一话术引导购课、加群或领券。',
          '同时搜索该方案的“争议 / 投诉 / 适用边界”，补全另一侧信息。',
        ],
        cautionNotice: '本报告为“示例归档”演示案例，用于呈现如何结合官方基准、商业动机与民生利益审视网络长文。',
      },
    },
  ];

  const state = {
    mode: 'url',
    contentType: 'auto',
    activeTrack: 'all',
    currentReport: SAMPLE_CASES[0],
    currentHistoryId: null,
    history: [],
    pendingDeleteId: null,
    loading: false,
    videoMeta: null,
    videoFrames: [],
    imageDataUrl: '',
    imageMeta: null,
    statusMessage: null, // { type: 'notice' | 'error', text: string, meta?: object }
  };

  function esc(value) {
    return String(value ?? '').replace(/[&<>"']/g, ch => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    })[ch]);
  }

  function safeHref(url) {
    const raw = String(url || '').trim();
    if (!raw) return '';
    try {
      const parsed = new URL(raw);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.href;
    } catch {}
    return '';
  }

  function formatBytes(bytes) {
    const n = Number(bytes || 0);
    if (!n) return '0 KB';
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
    return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  }

  function formatDate(iso) {
    if (!iso || iso === '示例归档') return iso || '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso).slice(0, 16);
    const pad = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function scoreTone(score) {
    const n = Number(score || 0);
    if (n >= 70) return 'high';
    if (n >= 45) return 'mid';
    return 'low';
  }

  function levelClass(level) {
    if (level === '高') return 'high';
    if (level === '低') return 'low';
    return 'mid';
  }

  async function api(url, options = {}) {
    const res = await fetch(url, {
      credentials: 'same-origin',
      cache: 'no-store',
      ...options,
      headers: {
        Accept: 'application/json',
        ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(options.headers || {}),
      },
    });
    const payload = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, payload };
  }

  // Extract metadata & up to 4 JPEG keyframes from a local video purely in-browser
  function extractLocalVideo(file) {
    return new Promise((resolve, reject) => {
      if (!file || !file.type.startsWith('video/')) {
        reject(new Error('请选择有效的视频文件（如 MP4、WebM、MOV）。'));
        return;
      }
      const objectUrl = URL.createObjectURL(file);
      const video = document.createElement('video');
      video.preload = 'auto';
      video.muted = true;
      video.playsInline = true;
      video.crossOrigin = 'anonymous';
      video.src = objectUrl;

      let settled = false;
      const cleanup = () => {
        try {
          video.pause();
          video.removeAttribute('src');
          video.load();
        } catch {}
        URL.revokeObjectURL(objectUrl);
      };

      const timeout = setTimeout(() => {
        if (!settled) {
          settled = true;
          cleanup();
          reject(new Error('读取本地视频元数据超时，请尝试较小的视频片段或改用字幕文本核查。'));
        }
      }, 15000);

      video.addEventListener('error', () => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        cleanup();
        reject(new Error('当前浏览器无法解码该视频格式，建议转换为 MP4 后重试。'));
      }, { once: true });

      video.addEventListener('loadedmetadata', async () => {
        if (settled) return;
        const duration = Number.isFinite(video.duration) ? video.duration : 0;
        const width = video.videoWidth || 0;
        const height = video.videoHeight || 0;
        const meta = {
          name: file.name,
          sizeBytes: file.size,
          durationSec: duration,
          width,
          height,
          mimeType: file.type || 'video/mp4',
          timestamps: [],
        };

        const frames = [];
        try {
          if (duration > 0 && width > 0 && height > 0) {
            const ratios = [0.1, 0.35, 0.65, 0.9];
            const canvas = document.createElement('canvas');
            const scale = Math.min(1, 640 / Math.max(width, height));
            canvas.width = Math.max(1, Math.round(width * scale));
            canvas.height = Math.max(1, Math.round(height * scale));
            const ctx = canvas.getContext('2d');

            for (const r of ratios) {
              const targetTime = Math.min(Math.max(0.05, duration * r), Math.max(0.05, duration - 0.1));
              await new Promise(resSeek => {
                const done = () => resSeek();
                const seekTimer = setTimeout(done, 2500);
                video.addEventListener('seeked', () => {
                  clearTimeout(seekTimer);
                  done();
                }, { once: true });
                try { video.currentTime = targetTime; } catch { clearTimeout(seekTimer); done(); }
              });
              ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
              const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
              frames.push({ time: targetTime, dataUrl });
              meta.timestamps.push(Number(targetTime.toFixed(1)));
            }
          }
        } catch {
          // Keep metadata even if frame sampling fails in a restricted codec
        }

        settled = true;
        clearTimeout(timeout);
        cleanup();
        resolve({ meta, frames });
      }, { once: true });
    });
  }

  function compressLocalImage(file) {
    return new Promise((resolve, reject) => {
      if (!file || !file.type.startsWith('image/')) {
        reject(new Error('请选择有效的图片文件（PNG、JPG、WebP）。'));
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('读取图片失败。'));
      reader.onload = () => {
        const raw = String(reader.result || '');
        const img = new Image();
        img.onerror = () => reject(new Error('无法解析该图片文件。'));
        img.onload = () => {
          const maxEdge = 1280;
          const ratio = Math.min(1, maxEdge / Math.max(img.width, img.height));
          const w = Math.max(1, Math.round(img.width * ratio));
          const h = Math.max(1, Math.round(img.height * ratio));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          canvas.getContext('2d').drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
          resolve({
            dataUrl,
            meta: {
              name: file.name,
              sizeBytes: file.size,
              width: img.width,
              height: img.height,
            },
          });
        };
        img.src = raw;
      };
      reader.readAsDataURL(file);
    });
  }

  function renderStatusBanner() {
    const slot = document.getElementById('sy-status-slot');
    if (!slot) return;
    if (!state.statusMessage) {
      slot.innerHTML = '';
      return;
    }
    const { type, text, meta } = state.statusMessage;
    let metaHtml = '';
    if (meta && meta.fetchedMeta) {
      const fm = meta.fetchedMeta;
      metaHtml += `<div class="sy-meta-box">
        <strong>已从目标链接实际提取的页面信息：</strong>
        <div>标题：${esc(fm.title || '未检测到')}</div>
        <div>来源站点：${esc(fm.siteName || fm.hostname || '')}</div>
        ${fm.publishedTime ? `<div>标注发布时间：${esc(fm.publishedTime)}</div>` : '<div>标注发布时间：页面未提供</div>'}
        ${fm.description ? `<div>页面摘要：${esc(fm.description.slice(0, 220))}</div>` : ''}
      </div>`;
    }
    if (meta && meta.fetchWarning) {
      metaHtml += `<div class="sy-meta-box"><div>抓取提示：${esc(meta.fetchWarning)}</div></div>`;
    }
    if (meta && meta.videoMeta) {
      const vm = meta.videoMeta;
      metaHtml += `<div class="sy-meta-box">
        <strong>已提取的本地视频元数据：</strong>
        <div>文件：${esc(vm.name)} · 时长 ${Number(vm.durationSec || 0).toFixed(1)} 秒 · 分辨率 ${esc(vm.width)}×${esc(vm.height)} · ${formatBytes(vm.sizeBytes)} · 已抽样 ${Number(meta.frameCount || 0)} 帧</div>
      </div>`;
    }
    slot.innerHTML = `<div class="sy-status-banner ${type === 'error' ? 'error' : 'notice'}" role="status">${esc(text)}${metaHtml}</div>`;
  }

  function renderMediaArea() {
    const modePanels = document.querySelectorAll('[data-mode-panel]');
    modePanels.forEach(panel => {
      panel.hidden = panel.getAttribute('data-mode-panel') !== state.mode;
    });
    document.querySelectorAll('[data-mode-tab]').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-mode-tab') === state.mode);
    });
    document.querySelectorAll('[data-content-type]').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-content-type') === state.contentType);
    });
    const noteWrap = document.getElementById('sy-note-wrap');
    if (noteWrap) noteWrap.hidden = state.mode === 'text';

    const videoSlot = document.getElementById('sy-video-preview-slot');
    if (videoSlot) {
      if (!state.videoMeta) {
        videoSlot.innerHTML = '';
      } else {
        const vm = state.videoMeta;
        videoSlot.innerHTML = `
          <div class="sy-media-preview">
            <div class="sy-media-meta">
              <span class="tnum">${esc(vm.name)} · ${vm.durationSec.toFixed(1)} 秒 · ${vm.width}×${vm.height} · ${formatBytes(vm.sizeBytes)}</span>
              <button type="button" class="sy-ghost-btn" id="sy-clear-video">移除视频</button>
            </div>
            ${state.videoFrames.length ? `
              <div class="sy-frame-strip">
                ${state.videoFrames.map(f => `
                  <div class="sy-frame-item">
                    <img src="${f.dataUrl}" alt="视频关键帧 ${f.time.toFixed(1)} 秒">
                    <div class="sy-frame-cap">${f.time.toFixed(1)}s</div>
                  </div>
                `).join('')}
              </div>
            ` : '<div style="font-size:12.5px;color:var(--ink-muted);">已读取视频参数；未能自动抽取画面帧，可补充字幕或关键场景描述。</div>'}
          </div>`;
        document.getElementById('sy-clear-video')?.addEventListener('click', () => {
          state.videoMeta = null;
          state.videoFrames = [];
          const input = document.getElementById('sy-video-input');
          if (input) input.value = '';
          renderMediaArea();
        });
      }
    }

    const imageSlot = document.getElementById('sy-image-preview-slot');
    if (imageSlot) {
      if (!state.imageDataUrl) {
        imageSlot.innerHTML = '';
      } else {
        const im = state.imageMeta || {};
        imageSlot.innerHTML = `
          <div class="sy-media-preview">
            <div class="sy-media-meta">
              <span class="tnum">${esc(im.name || '已上传图片')} · ${im.width || '?'}×${im.height || '?'} · ${formatBytes(im.sizeBytes)}</span>
              <button type="button" class="sy-ghost-btn" id="sy-clear-image">移除图片</button>
            </div>
            <img class="sy-image-preview" src="${state.imageDataUrl}" alt="待核验图片预览">
          </div>`;
        document.getElementById('sy-clear-image')?.addEventListener('click', () => {
          state.imageDataUrl = '';
          state.imageMeta = null;
          const input = document.getElementById('sy-image-input');
          if (input) input.value = '';
          renderMediaArea();
        });
      }
    }
  }

  function renderReport() {
    const container = document.getElementById('sy-report-container');
    if (!container || !state.currentReport) return;
    const item = state.currentReport;
    const r = item.result;
    const isSample = String(item.id || '').startsWith('sample-');
    const sourceUrl = safeHref(item.sourceUrl);
    const timeline = Array.isArray(r.timeline) ? r.timeline : [];
    const visibleTimeline = state.activeTrack === 'all'
      ? timeline
      : timeline.filter(entry => entry.track === state.activeTrack);

    const dims = [
      { key: 'authenticity', name: '真实性', obj: r.authenticity },
      { key: 'timeliness', name: '时效性', obj: r.timeliness, extra: r.timeliness?.eventDate },
      { key: 'accuracy', name: '准确性', obj: r.accuracy },
    ];

    const risks = [
      { label: '断章', desc: '是否裁剪前因后果', obj: r.trafficAudit?.outOfContext },
      { label: '取义', desc: '是否曲解原话与数据', obj: r.trafficAudit?.distortion },
      { label: '搞对立', desc: '是否挑动群体情绪', obj: r.trafficAudit?.polarization },
    ];

    container.innerHTML = `
      <article class="sy-report">
        <div class="sy-report-kicker">
          <span>
            <strong class="sy-report-source-tag ${isSample ? 'sample' : ''}">${esc(item.sourceLabel || (isSample ? '示例归档' : '实时核查归档'))}</strong>
            · ${esc(TYPE_LABELS[r.contentType] || '内容')}
            · 综合判断：${esc(r.overallVerdict || '待核实')}
          </span>
          <span class="tnum">${esc(formatDate(item.createdAt))}</span>
        </div>

        <h2 class="sy-report-title">${esc(r.title)}</h2>
        <p class="sy-report-summary">${esc(r.summary)}</p>

        <div class="sy-claim-strip">
          <strong>核心论断：</strong>${esc(r.coreClaim || '暂未提取')}
          ${sourceUrl ? ` · <a href="${esc(sourceUrl)}" target="_blank" rel="noopener noreferrer" style="text-decoration:underline;">原始链接 ↗</a>` : ''}
        </div>

        <div class="sy-verdict-grid">
          ${dims.map(d => {
            const score = Number(d.obj?.score ?? 0);
            const tone = scoreTone(score);
            return `
              <div class="sy-verdict-cell">
                <div class="sy-verdict-top">
                  <span class="sy-verdict-name">${esc(d.name)}</span>
                  <span class="sy-verdict-score">${esc(score)}<small>/100</small></span>
                </div>
                <div class="sy-verdict-bar"><div class="sy-verdict-bar-fill ${tone}" style="width:${Math.max(0, Math.min(100, score))}%"></div></div>
                <div class="sy-verdict-label">${esc(d.obj?.verdict || '待核实')}</div>
                ${d.extra ? `<div style="font-size:12px;color:var(--ink-primary);">时间判断：${esc(d.extra)}</div>` : ''}
                <div class="sy-verdict-rationale">${esc(d.obj?.rationale || '')}</div>
              </div>
            `;
          }).join('')}
        </div>

        <div class="sy-subhead" id="traffic-audit">
          <h3>反流量偏差审查</h3>
          <span>警惕为了争抢流量而断章、取义、制造对立</span>
        </div>
        <div class="sy-audit-grid">
          ${risks.map(rk => {
            const level = rk.obj?.level || '中';
            return `
              <div class="sy-audit-card">
                <div class="sy-audit-top">
                  <span class="sy-audit-term">${esc(rk.label)}</span>
                  <span class="sy-audit-level ${levelClass(level)}">风险：${esc(level)}</span>
                </div>
                <div style="font-size:11.5px;color:var(--ink-muted);">${esc(rk.desc)}</div>
                <p class="sy-audit-note">${esc(rk.obj?.note || '')}</p>
              </div>
            `;
          }).join('')}
        </div>
        <div class="sy-intent-note"><strong>编辑提醒：</strong>${esc(r.trafficAudit?.originalIntentNote || '')}</div>

        <div class="sy-subhead" id="timeline">
          <h3>三 + 一 视角时间轴</h3>
          <span>三个主视角交叉印证，另附一项未证实的小道推断</span>
        </div>

        <div class="sy-track-legend">
          <div class="sy-legend-item official"><span class="sy-legend-title">官方政策</span><span class="sy-legend-desc">${TRACK_META.official.desc}</span></div>
          <div class="sy-legend-item commercial"><span class="sy-legend-title">商业逐利</span><span class="sy-legend-desc">${TRACK_META.commercial.desc}</span></div>
          <div class="sy-legend-item public"><span class="sy-legend-title">民生公正</span><span class="sy-legend-desc">${TRACK_META.public.desc}</span></div>
          <div class="sy-legend-item rumor"><span class="sy-legend-title">＋ 小道推断</span><span class="sy-legend-desc">${TRACK_META.rumor.desc}</span></div>
        </div>

        <div class="sy-track-filters" role="tablist" aria-label="时间轴视角筛选">
          ${[
            ['all', `全部视角 (${timeline.length})`],
            ['official', `官方政策 (${timeline.filter(t => t.track === 'official').length})`],
            ['commercial', `商业逐利 (${timeline.filter(t => t.track === 'commercial').length})`],
            ['public', `民生公正 (${timeline.filter(t => t.track === 'public').length})`],
            ['rumor', `小道推断 (${timeline.filter(t => t.track === 'rumor').length})`],
          ].map(([key, label]) => `
            <button type="button" class="sy-track-btn ${state.activeTrack === key ? 'active' : ''}" data-track="${key}">${esc(label)}</button>
          `).join('')}
        </div>

        <div class="sy-timeline">
          ${visibleTimeline.length ? visibleTimeline.map(entry => {
            const tm = TRACK_META[entry.track] || TRACK_META.rumor;
            const isRumor = entry.track === 'rumor';
            return `
              <div class="sy-timeline-item">
                <div class="sy-tl-date-col">
                  <div class="sy-tl-date">${esc(entry.date)}</div>
                  <div class="sy-tl-stage">${esc(entry.stage)}</div>
                </div>
                <div class="sy-tl-card ${esc(entry.track)}">
                  <div class="sy-tl-meta">
                    <span class="sy-tl-track-name">${isRumor ? '＋ ' : ''}${esc(tm.label)}</span>
                    <span>·</span>
                    <span>可信度：${esc(entry.confidence)}</span>
                    ${isRumor ? '<span>·</span><span>未证实推断，切勿当作定论</span>' : ''}
                  </div>
                  <h4 class="sy-tl-headline">${esc(entry.headline)}</h4>
                  <p class="sy-tl-detail">${esc(entry.detail)}</p>
                  ${entry.sourceHint ? `<div class="sy-tl-source">依据 / 待核查线索：${esc(entry.sourceHint)}</div>` : ''}
                </div>
              </div>
            `;
          }).join('') : '<div class="sy-empty-small">当前视角下暂无节点。</div>'}
        </div>

        <div class="sy-two-col">
          <div class="sy-list-box">
            <h4>仍需补齐的关键上下文</h4>
            <ul>${(r.missingContext || []).map(x => `<li>${esc(x)}</li>`).join('') || '<li>暂未列出额外缺失项。</li>'}</ul>
          </div>
          <div class="sy-list-box">
            <h4>建议执行的独立核查步骤</h4>
            <ol>${(r.verificationSteps || []).map(x => `<li>${esc(x)}</li>`).join('') || '<li>请回溯原始出处并比对多方独立信源。</li>'}</ol>
          </div>
        </div>

        <div class="sy-caution"><strong>审慎说明：</strong>${esc(r.cautionNotice || '本报告仅基于当前提供的材料生成，重要结论请务必与原始出处及权威公告交叉核验。')}</div>
      </article>
    `;

    container.querySelectorAll('[data-track]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.activeTrack = btn.getAttribute('data-track');
        renderReport();
      });
    });
  }

  function renderHistory() {
    const list = document.getElementById('sy-history-list');
    const count = document.getElementById('sy-history-count');
    if (!list) return;
    if (count) count.textContent = `${state.history.length} 条`;
    if (!state.history.length) {
      list.innerHTML = '<div class="sy-empty-small">暂无实时核查记录。<br>提交链接、视频、图片或段子后将自动保存至此。</div>';
      return;
    }
    list.innerHTML = state.history.map(item => `
      <div class="sy-history-item ${state.currentHistoryId === item.id ? 'active' : ''}">
        <button type="button" class="sy-history-open" data-open-history="${item.id}">
          <span class="sy-history-title">${esc(item.title)}</span>
          <span class="sy-history-meta tnum">
            <span>${esc(TYPE_LABELS[item.contentType] || '内容')}</span>
            <span>·</span>
            <span>真 ${esc(item.authScore)}</span>
            <span>时 ${esc(item.timeScore)}</span>
            <span>准 ${esc(item.accScore)}</span>
          </span>
          <span class="sy-history-meta tnum">${esc(formatDate(item.createdAt))}</span>
        </button>
        <div class="sy-history-actions">
          ${state.pendingDeleteId === item.id ? `
            <span style="font-size:11.5px;color:var(--ink-muted);">确认删除？</span>
            <button type="button" class="sy-link-danger" data-confirm-delete="${item.id}">删除</button>
            <button type="button" class="sy-ghost-btn" style="height:22px;padding:0 7px;font-size:11px;" data-cancel-delete="${item.id}">取消</button>
          ` : `
            <button type="button" class="sy-link-danger" data-ask-delete="${item.id}">删除</button>
          `}
        </div>
      </div>
    `).join('');

    list.querySelectorAll('[data-open-history]').forEach(btn => {
      btn.addEventListener('click', () => openHistoryItem(Number(btn.getAttribute('data-open-history'))));
    });
    list.querySelectorAll('[data-ask-delete]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.pendingDeleteId = Number(btn.getAttribute('data-ask-delete'));
        renderHistory();
      });
    });
    list.querySelectorAll('[data-cancel-delete]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.pendingDeleteId = null;
        renderHistory();
      });
    });
    list.querySelectorAll('[data-confirm-delete]').forEach(btn => {
      btn.addEventListener('click', () => deleteHistoryItem(Number(btn.getAttribute('data-confirm-delete'))));
    });
  }

  function renderSamples() {
    const grid = document.getElementById('sy-samples-grid');
    if (!grid) return;
    grid.innerHTML = SAMPLE_CASES.map(sc => `
      <button type="button" class="sy-sample-card ${state.currentReport?.id === sc.id ? 'active' : ''}" data-sample-id="${esc(sc.id)}">
        <div class="sy-sample-meta">${esc(sc.sourceLabel)} · ${esc(TYPE_LABELS[sc.result.contentType] || '内容')}</div>
        <h3 class="sy-sample-title">${esc(sc.result.title)}</h3>
        <p class="sy-sample-desc">${esc(sc.result.summary)}</p>
        <div class="sy-sample-foot">查看三+一时间轴与审查报告 →</div>
      </button>
    `).join('');

    grid.querySelectorAll('[data-sample-id]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-sample-id');
        const found = SAMPLE_CASES.find(s => s.id === id);
        if (!found) return;
        state.currentReport = found;
        state.currentHistoryId = null;
        state.activeTrack = 'all';
        renderSamples();
        renderHistory();
        renderReport();
        document.getElementById('report')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  }

  async function loadHistory() {
    const { ok, payload } = await api('/api/v1/analyses');
    if (ok && Array.isArray(payload?.data?.items)) {
      state.history = payload.data.items;
      renderHistory();
    }
  }

  async function openHistoryItem(id) {
    const { ok, payload } = await api(`/api/v1/analyses/${id}`);
    if (!ok || !payload?.data?.result) {
      state.statusMessage = { type: 'error', text: payload?.message || '读取该条核查记录失败。' };
      renderStatusBanner();
      return;
    }
    const d = payload.data;
    state.currentHistoryId = d.id;
    state.currentReport = {
      id: `history-${d.id}`,
      sourceLabel: `实时核查归档 · ${MODE_LABELS[d.mode] || d.mode}`,
      sourceUrl: d.sourceUrl || '',
      createdAt: d.createdAt,
      result: d.result,
    };
    state.activeTrack = 'all';
    renderSamples();
    renderHistory();
    renderReport();
    document.getElementById('report')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function deleteHistoryItem(id) {
    const { ok, payload } = await api(`/api/v1/analyses/${id}`, { method: 'DELETE' });
    state.pendingDeleteId = null;
    if (!ok) {
      state.statusMessage = { type: 'error', text: payload?.message || '删除记录失败。' };
      renderStatusBanner();
      return;
    }
    state.history = state.history.filter(item => item.id !== id);
    if (state.currentHistoryId === id) {
      state.currentHistoryId = null;
      state.currentReport = SAMPLE_CASES[0];
      renderReport();
    }
    renderHistory();
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (state.loading) return;

    const urlVal = (document.getElementById('sy-url-input')?.value || '').trim();
    const noteVal = (document.getElementById('sy-note-input')?.value || '').trim();
    const textVal = (document.getElementById('sy-text-input')?.value || '').trim();

    const body = {
      mode: state.mode,
      contentType: state.contentType,
      url: state.mode === 'url' ? urlVal : '',
      text: state.mode === 'text' ? textVal : noteVal,
      videoMeta: state.mode === 'video' ? state.videoMeta : null,
      frames: state.mode === 'video' ? state.videoFrames.map(f => f.dataUrl) : [],
      imageDataUrl: state.mode === 'image' ? state.imageDataUrl : '',
    };

    const submitBtn = document.getElementById('sy-submit-btn');
    state.loading = true;
    state.statusMessage = null;
    renderStatusBanner();
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = '正在核查并梳理时间轴…';
    }

    try {
      const { ok, status, payload } = await api('/api/v1/analyze', {
        method: 'POST',
        body: JSON.stringify(body),
      });
      if (!ok) {
        state.statusMessage = {
          type: status === 503 ? 'notice' : 'error',
          text: payload?.message || '分析请求未完成，请稍后重试。',
          meta: payload?.data || null,
        };
        renderStatusBanner();
        return;
      }
      const d = payload.data;
      state.currentHistoryId = d.id || null;
      state.currentReport = {
        id: d.id ? `history-${d.id}` : `live-${Date.now()}`,
        sourceLabel: `实时核查报告 · ${MODE_LABELS[d.mode] || d.mode}`,
        sourceUrl: d.sourceUrl || urlVal,
        createdAt: d.createdAt || new Date().toISOString(),
        result: d.result,
      };
      state.activeTrack = 'all';
      renderSamples();
      renderReport();
      await loadHistory();
      document.getElementById('report')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch {
      state.statusMessage = { type: 'error', text: '网络请求异常，未能连接到核查服务。' };
      renderStatusBanner();
    } finally {
      state.loading = false;
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = '开始溯源核查';
      }
    }
  }

  function bindDropzone(zoneId, inputId, handler) {
    const zone = document.getElementById(zoneId);
    const input = document.getElementById(inputId);
    if (!zone || !input) return;

    zone.addEventListener('click', () => input.click());
    zone.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        input.click();
      }
    });
    zone.addEventListener('dragover', e => {
      e.preventDefault();
      zone.classList.add('dragging');
    });
    zone.addEventListener('dragleave', () => zone.classList.remove('dragging'));
    zone.addEventListener('drop', e => {
      e.preventDefault();
      zone.classList.remove('dragging');
      const file = e.dataTransfer?.files?.[0];
      if (file) handler(file);
    });
    input.addEventListener('change', () => {
      const file = input.files?.[0];
      if (file) handler(file);
    });
  }

  function init() {
    document.querySelectorAll('[data-mode-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.mode = btn.getAttribute('data-mode-tab');
        state.statusMessage = null;
        renderStatusBanner();
        renderMediaArea();
      });
    });

    document.querySelectorAll('[data-content-type]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.contentType = btn.getAttribute('data-content-type');
        renderMediaArea();
      });
    });

    bindDropzone('sy-video-dropzone', 'sy-video-input', async file => {
      state.statusMessage = { type: 'notice', text: '正在本机读取视频参数并抽样关键帧…' };
      renderStatusBanner();
      try {
        const extracted = await extractLocalVideo(file);
        state.videoMeta = extracted.meta;
        state.videoFrames = extracted.frames;
        state.statusMessage = null;
        renderStatusBanner();
        renderMediaArea();
      } catch (err) {
        state.statusMessage = { type: 'error', text: err.message };
        renderStatusBanner();
      }
    });

    bindDropzone('sy-image-dropzone', 'sy-image-input', async file => {
      try {
        const compressed = await compressLocalImage(file);
        state.imageDataUrl = compressed.dataUrl;
        state.imageMeta = compressed.meta;
        state.statusMessage = null;
        renderStatusBanner();
        renderMediaArea();
      } catch (err) {
        state.statusMessage = { type: 'error', text: err.message };
        renderStatusBanner();
      }
    });

    document.getElementById('sy-analyzer-form')?.addEventListener('submit', handleSubmit);

    renderMediaArea();
    renderSamples();
    renderReport();
    loadHistory();
  }

  init();
})();
