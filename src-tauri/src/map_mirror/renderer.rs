use super::model::Layout;
use windows::{
    core::{s, Interface, Result, PCSTR},
    Win32::{
        Foundation::*,
        Graphics::{
            Direct3D::{Fxc::D3DCompile, *},
            Direct3D11::*,
            Dxgi::{Common::*, *},
        },
    },
};

pub struct Renderer {
    pub device: ID3D11Device,
    ctx: ID3D11DeviceContext,
    chain: IDXGISwapChain1,
    target: ID3D11RenderTargetView,
    texture: ID3D11Texture2D,
    srv: ID3D11ShaderResourceView,
    layout: Layout,
    #[cfg(test)]
    pub verify_pattern: bool,
}
unsafe fn shader(entry: PCSTR, model: PCSTR) -> Result<ID3DBlob> {
    let source = include_bytes!("scale.hlsl");
    let mut code = None;
    D3DCompile(
        source.as_ptr().cast(),
        source.len(),
        None,
        None,
        None,
        entry,
        model,
        0,
        0,
        &mut code,
        None,
    )?;
    Ok(code.unwrap())
}
unsafe fn bytes(blob: &ID3DBlob) -> &[u8] {
    std::slice::from_raw_parts(blob.GetBufferPointer().cast(), blob.GetBufferSize())
}

impl Renderer {
    pub unsafe fn new(hwnd: HWND, layout: Layout) -> Result<Self> {
        let (mut device, mut ctx) = (None, None);
        D3D11CreateDevice(
            None,
            D3D_DRIVER_TYPE_HARDWARE,
            HMODULE::default(),
            D3D11_CREATE_DEVICE_BGRA_SUPPORT,
            Some(&[D3D_FEATURE_LEVEL_11_0]),
            D3D11_SDK_VERSION,
            Some(&mut device),
            None,
            Some(&mut ctx),
        )?;
        let (device, ctx) = (device.unwrap(), ctx.unwrap());
        let dx: IDXGIDevice1 = device.cast()?;
        // WGC uses the same device from its free-threaded frame pool.
        let _ = ctx
            .cast::<ID3D11Multithread>()?
            .SetMultithreadProtected(true);
        dx.SetMaximumFrameLatency(1)?;
        let factory: IDXGIFactory2 = dx.GetAdapter()?.GetParent()?;
        let format = DXGI_FORMAT_B8G8R8A8_UNORM;
        let sample = DXGI_SAMPLE_DESC {
            Count: 1,
            Quality: 0,
        };
        let chain = factory.CreateSwapChainForHwnd(
            &device,
            hwnd,
            &DXGI_SWAP_CHAIN_DESC1 {
                Width: layout.window.w,
                Height: layout.window.h,
                Format: format,
                SampleDesc: sample,
                BufferUsage: DXGI_USAGE_RENDER_TARGET_OUTPUT,
                BufferCount: 2,
                SwapEffect: DXGI_SWAP_EFFECT_FLIP_DISCARD,
                AlphaMode: DXGI_ALPHA_MODE_IGNORE,
                ..Default::default()
            },
            None,
            None,
        )?;
        factory.MakeWindowAssociation(hwnd, DXGI_MWA_NO_ALT_ENTER)?;
        let back: ID3D11Texture2D = chain.GetBuffer(0)?;
        let mut target = None;
        device.CreateRenderTargetView(&back, None, Some(&mut target))?;
        let mut texture = None;
        device.CreateTexture2D(
            &D3D11_TEXTURE2D_DESC {
                Width: layout.crop.w,
                Height: layout.crop.h,
                MipLevels: 1,
                ArraySize: 1,
                Format: format,
                SampleDesc: sample,
                Usage: D3D11_USAGE_DEFAULT,
                BindFlags: D3D11_BIND_SHADER_RESOURCE.0 as u32,
                ..Default::default()
            },
            None,
            Some(&mut texture),
        )?;
        let texture = texture.unwrap();
        let mut srv = None;
        device.CreateShaderResourceView(&texture, None, Some(&mut srv))?;
        let (mut vs, mut ps, mut sampler) = (None, None, None);
        device.CreateVertexShader(bytes(&shader(s!("vs"), s!("vs_5_0"))?), None, Some(&mut vs))?;
        device.CreatePixelShader(bytes(&shader(s!("ps"), s!("ps_5_0"))?), None, Some(&mut ps))?;
        device.CreateSamplerState(
            &D3D11_SAMPLER_DESC {
                Filter: D3D11_FILTER_MIN_MAG_MIP_LINEAR,
                AddressU: D3D11_TEXTURE_ADDRESS_CLAMP,
                AddressV: D3D11_TEXTURE_ADDRESS_CLAMP,
                AddressW: D3D11_TEXTURE_ADDRESS_CLAMP,
                ComparisonFunc: D3D11_COMPARISON_NEVER,
                MaxAnisotropy: 1,
                ..Default::default()
            },
            Some(&mut sampler),
        )?;
        ctx.IASetPrimitiveTopology(D3D_PRIMITIVE_TOPOLOGY_TRIANGLELIST);
        ctx.VSSetShader(vs.as_ref(), None);
        ctx.PSSetShader(ps.as_ref(), None);
        ctx.PSSetSamplers(0, Some(&[sampler]));
        let a = layout.view;
        ctx.RSSetViewports(Some(&[D3D11_VIEWPORT {
            TopLeftX: a.x as f32,
            TopLeftY: a.y as f32,
            Width: a.w as f32,
            Height: a.h as f32,
            MaxDepth: 1.,
            MinDepth: 0.,
        }]));
        Ok(Self {
            device,
            ctx,
            chain,
            target: target.unwrap(),
            texture,
            srv: srv.unwrap(),
            layout,
            #[cfg(test)]
            verify_pattern: false,
        })
    }
    pub unsafe fn draw(&self, input: &ID3D11Texture2D) -> Result<bool> {
        let a = self.layout.crop;
        let (left, top) = (a.x as u32, a.y as u32);
        self.ctx.CopySubresourceRegion(
            &self.texture,
            0,
            0,
            0,
            0,
            input,
            0,
            Some(&D3D11_BOX {
                left,
                top,
                right: left + a.w,
                bottom: top + a.h,
                front: 0,
                back: 1,
            }),
        );
        self.ctx
            .ClearRenderTargetView(&self.target, &self.layout.color);
        self.ctx
            .OMSetRenderTargets(Some(&[Some(self.target.clone())]), None);
        self.ctx
            .PSSetShaderResources(0, Some(&[Some(self.srv.clone())]));
        self.ctx.Draw(3, 0);
        self.ctx.PSSetShaderResources(0, Some(&[None]));
        #[cfg(test)]
        if self.verify_pattern {
            self.check_test_pattern()?;
        }
        let hr = self.chain.Present(0, DXGI_PRESENT_DO_NOT_WAIT);
        if hr == DXGI_ERROR_WAS_STILL_DRAWING || hr == DXGI_STATUS_OCCLUDED {
            return Ok(false);
        }
        hr.ok()?;
        Ok(true)
    }
}
impl Drop for Renderer {
    fn drop(&mut self) {
        unsafe {
            self.ctx.ClearState();
            self.ctx.Flush();
        }
    }
}

// The interactive test uses a white STATIC control against black margins.
// This path is absent from application builds.
#[cfg(test)]
impl Renderer {
    unsafe fn check_test_pattern(&self) -> Result<()> {
        let back: ID3D11Texture2D = self.chain.GetBuffer(0)?;
        let mut sample = None;
        self.device.CreateTexture2D(
            &D3D11_TEXTURE2D_DESC {
                Width: 1,
                Height: 1,
                MipLevels: 1,
                ArraySize: 1,
                Format: DXGI_FORMAT_B8G8R8A8_UNORM,
                SampleDesc: DXGI_SAMPLE_DESC {
                    Count: 1,
                    Quality: 0,
                },
                Usage: D3D11_USAGE_STAGING,
                CPUAccessFlags: D3D11_CPU_ACCESS_READ.0 as u32,
                ..Default::default()
            },
            None,
            Some(&mut sample),
        )?;
        let sample = sample.unwrap();
        for (x, bright) in [(50, true), (2, false), (90, true)] {
            self.ctx.CopySubresourceRegion(
                &sample,
                0,
                0,
                0,
                0,
                if x == 50 { &self.texture } else { &back },
                0,
                Some(&D3D11_BOX {
                    left: x,
                    top: 90,
                    right: x + 1,
                    bottom: 91,
                    front: 0,
                    back: 1,
                }),
            );
            let mut mapped = D3D11_MAPPED_SUBRESOURCE::default();
            self.ctx
                .Map(&sample, 0, D3D11_MAP_READ, 0, Some(&mut mapped))?;
            let rgb = *(mapped.pData as *const [u8; 3]);
            self.ctx.Unmap(&sample, 0);

            assert!(
                rgb.iter().all(|v| if bright { *v > 100 } else { *v < 5 }),
                "x={x}: {rgb:?}"
            );
        }
        Ok(())
    }
}
