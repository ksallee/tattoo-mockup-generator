<script>
	/** Before and after, one over the other, split where the slider says. */
	/** @type {{before: string, after: string}} */
	let { before, after } = $props();
	let pos = $state(55);
</script>

<div class="cmp">
	<div class="well">
		<div class="frame">
			<img src={before} alt="Before" />
			<div class="after" style:clip-path="inset(0 {100 - pos}% 0 0)"><img src={after} alt="With the tattoo" /></div>
			<div class="line" style:left="{pos}%" aria-hidden="true"></div>
			<span class="tag l">Tattoo</span>
			<span class="tag r">Before</span>
		</div>
	</div>
	<label class="slide">Compare <input type="range" min="0" max="100" bind:value={pos} /></label>
</div>

<style>
	.cmp {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.well {
		display: flex;
		justify-content: center;
		background: var(--stage);
		border-radius: 8px;
		padding: 10px;
	}
	.frame {
		position: relative;
		width: min(100%, 960px, 58vh);
		aspect-ratio: 3 / 4;
		border-radius: 6px;
		overflow: hidden;
	}
	.frame img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.after {
		position: absolute;
		inset: 0;
	}
	.line {
		position: absolute;
		top: 0;
		bottom: 0;
		width: 3px;
		margin-left: -1px;
		background: #fff;
		box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.25);
	}
	.tag {
		position: absolute;
		top: 12px;
		background: rgba(21, 21, 21, 0.78);
		color: #fff;
		font-size: 11.5px;
		font-weight: 600;
		padding: 2px 8px;
		border-radius: 999px;
	}
	.l {
		left: 12px;
	}
	.r {
		right: 12px;
	}
	.slide {
		display: flex;
		align-items: center;
		gap: 10px;
		font-size: 12px;
		font-weight: 500;
	}
	.slide input {
		flex: 1;
		accent-color: var(--acc);
	}
</style>
